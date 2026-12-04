
const API = import.meta.env.PROD
  ? "https://knowledgeai-sthv.onrender.com/api"
  : "http://127.0.0.1:8003/api";
  
export async function getDashboard() {
  const response = await fetch(`${API}/dashboard`);
  if (!response.ok) throw new Error("Failed to load dashboard");
  return response.json();
}

export async function getDocuments() {
  const response = await fetch(`${API}/documents`);
  if (!response.ok) throw new Error("Failed to load documents");
  return response.json();
}

export async function uploadDocument(file: File) {
  const form = new FormData();
  form.append("file", file);

  const response = await fetch(`${API}/documents`, {
    method: "POST",
    body: form,
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || "Upload failed");
  return data;
}

export async function askQuestion(question: string) {
  const response = await fetch(`${API}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });

  const data = await response.json();
  if (!response.ok) throw new Error(data.detail || "Question failed");
  return data;
}

export async function deleteDocument(id: number) {
  const response = await fetch(`${API}/documents/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) throw new Error("Delete failed");
  return response.json();
}
