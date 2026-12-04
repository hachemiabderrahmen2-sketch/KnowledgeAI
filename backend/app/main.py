
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from pydantic import BaseModel
from pathlib import Path
import fitz
import re

from .database import Base, engine, SessionLocal
from .models import Document, DocumentChunk

Base.metadata.create_all(bind=engine)

app = FastAPI(title="KnowledgeAI API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5176",
        "https://knowledge-ai-nine.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def split_text(text: str, chunk_size: int = 700):
    words = text.split()
    chunks = []

    for i in range(0, len(words), chunk_size):
        chunk = " ".join(words[i:i + chunk_size])
        if chunk.strip():
            chunks.append(chunk)

    return chunks


@app.get("/")
def home():
    return {"message": "KnowledgeAI API is running"}


@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db)):
    return {
        "documents": db.query(Document).count(),
        "chunks": db.query(DocumentChunk).count()
    }


@app.get("/api/documents")
def list_documents(db: Session = Depends(get_db)):
    documents = db.query(Document).order_by(
        Document.uploaded_at.desc()
    ).all()

    return [
        {
            "id": doc.id,
            "filename": doc.filename,
            "uploaded_at": doc.uploaded_at.isoformat()
        }
        for doc in documents
    ]


@app.post("/api/documents")
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(400, "Only PDF files are supported")

    content_bytes = await file.read()

    if not content_bytes:
        raise HTTPException(400, "The PDF file is empty")

    try:
        pdf = fitz.open(stream=content_bytes, filetype="pdf")
        text = "\n".join(page.get_text() for page in pdf)
        pdf.close()
    except Exception:
        raise HTTPException(400, "Could not read this PDF")

    if not text.strip():
        raise HTTPException(
            400,
            "No readable text found. Scanned PDFs require OCR."
        )

    document = Document(
        filename=file.filename,
        content=text
    )

    db.add(document)
    db.commit()
    db.refresh(document)

    chunks = split_text(text)

    for index, chunk in enumerate(chunks):
        db.add(DocumentChunk(
            document_id=document.id,
            content=chunk,
            chunk_index=index
        ))

    db.commit()

    return {
        "message": "Document uploaded successfully",
        "document_id": document.id,
        "filename": document.filename,
        "chunks": len(chunks)
    }


class QuestionRequest(BaseModel):
    question: str


@app.post("/api/ask")
def ask_question(
    request: QuestionRequest,
    db: Session = Depends(get_db)
):
    question = request.question.strip()

    if not question:
        raise HTTPException(400, "Question cannot be empty")

    chunks = db.query(DocumentChunk).all()

    if not chunks:
        raise HTTPException(400, "Upload a PDF first")

    documents = {
        doc.id: doc.filename
        for doc in db.query(Document).all()
    }

    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity

    contents = [chunk.content for chunk in chunks]

    vectorizer = TfidfVectorizer(
        stop_words=None,
        ngram_range=(1, 2)
    )

    try:
        matrix = vectorizer.fit_transform(contents + [question])
        scores = cosine_similarity(
            matrix[-1],
            matrix[:-1]
        ).flatten()
    except ValueError:
        raise HTTPException(400, "Could not analyze the question")

    ranked = scores.argsort()[::-1][:3]

    results = []

    for index in ranked:
        if scores[index] <= 0:
            continue

        chunk = chunks[index]
        results.append({
            "filename": documents.get(chunk.document_id, "Unknown"),
            "content": chunk.content,
            "score": round(float(scores[index]), 3)
        })

    if not results:
        return {
            "answer": "لم أجد مقطعاً ذا صلة بسؤالك في الوثائق.",
            "sources": []
        }

    answer = "\n\n".join(item["content"] for item in results)

    return {
        "answer": answer,
        "sources": results
    }


@app.delete("/api/documents/{document_id}")
def delete_document(
    document_id: int,
    db: Session = Depends(get_db)
):
    document = db.query(Document).filter(
        Document.id == document_id
    ).first()

    if not document:
        raise HTTPException(404, "Document not found")

    db.query(DocumentChunk).filter(
        DocumentChunk.document_id == document_id
    ).delete()

    db.delete(document)
    db.commit()

    return {"message": "Document deleted successfully"}
