import React, { useEffect, useState } from "react";

export default function App() {
  const [title, setTitle] = useState("");
  const [type, setType] = useState("movie");
  const [file, setFile] = useState(null);
  const [pending, setPending] = useState([]);
  const [published, setPublished] = useState([]);
  const [adminMode, setAdminMode] = useState(false);
  const [adminPass, setAdminPass] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchLists();
  }, []);

  async function fetchLists() {
    try {
      const base = import.meta.env.VITE_API_BASE || '';
      const [pResp, pubResp] = await Promise.all([
        fetch(`${base}/api/pending`),
        fetch(`${base}/api/published`),
      ]);
      const [pJson, pubJson] = await Promise.all([pResp.json(), pubResp.json()]);
      setPending(pJson || []);
      setPublished(pubJson || []);
    } catch (e) {
      console.error(e);
    }
  }

  async function handleUpload(e) {
    e.preventDefault();
    if (!file || !title) return setMessage("Please provide title and file.");

    const fd = new FormData();
    fd.append("title", title);
    fd.append("type", type);
    fd.append("file", file);

    setMessage("Uploading...");
    const base = import.meta.env.VITE_API_BASE || '';
    const res = await fetch(`${base}/api/upload`, { method: "POST", body: fd });
    const j = await res.json();
    setMessage(j.message || "Uploaded");
    setTitle("");
    setFile(null);
    fetchLists();
  }

  async function tryAdmin() {
    if (adminPass === "") return setMessage("Enter admin password");
    // simple client-side gated toggle; backend also checks password
    if (adminPass === "admin123") {
      setAdminMode(true);
      setMessage("Admin mode ON (demo password)");
    } else {
      setMessage("Wrong password (demo)");
    }
  }

  async function approve(id) {
    const base = import.meta.env.VITE_API_BASE || '';
    const res = await fetch(`${base}/api/approve/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ adminPass }) });
    const j = await res.json();
    setMessage(j.message || "OK");
    fetchLists();
  }

  return (
    <div className="min-h-screen p-6 bg-gray-50">
      <div className="max-w-4xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-3xl font-bold">Movies & Anime Hub (Uploader)</h1>
          <div className="text-sm">
            <input className="border p-1 mr-2" placeholder="admin pass" value={adminPass} onChange={e=>setAdminPass(e.target.value)} />
            <button onClick={tryAdmin} className="px-3 py-1 rounded bg-slate-700 text-white">Admin</button>
          </div>
        </header>

        <section className="mb-6 p-4 bg-white rounded shadow">
          <h2 className="font-semibold mb-2">Upload new (will be pending approval)</h2>
          <form onSubmit={handleUpload} className="flex gap-2 flex-col sm:flex-row sm:items-center">
            <input value={title} onChange={e=>setTitle(e.target.value)} placeholder="Title" className="border p-2 rounded flex-1" />
            <select value={type} onChange={e=>setType(e.target.value)} className="border p-2 rounded">
              <option value="movie">Movie</option>
              <option value="anime">Anime</option>
              <option value="other">Other</option>
            </select>
            <input type="file" onChange={e=>setFile(e.target.files[0])} className="border p-2 rounded" />
            <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded">Upload</button>
          </form>
          <p className="text-sm text-gray-600 mt-2">Uploaded files are stored on the server and remain hidden until you approve them.</p>
          {message && <div className="mt-2 text-sm">{message}</div>}
        </section>

        <section className="mb-6">
          <h3 className="text-xl font-semibold">Published</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            {published.map(item => (
              <div key={item.id} className="p-3 bg-white rounded shadow">
                <div className="font-semibold">{item.title}</div>
                <div className="text-sm text-gray-500">{item.type} • {new Date(item.uploadedAt).toLocaleString()}</div>
                <div className="mt-2">
                  <a className="underline" href={item.downloadShort || (`https://cuty.io/YOUR_SHORTCODE?url=${encodeURIComponent(item.downloadUrl)}`)} target="_blank" rel="noreferrer">Download via cuty.io</a>
                </div>
              </div>
            ))}
            {published.length===0 && <div className="text-sm text-gray-500">No published items yet.</div>}
          </div>
        </section>

        <section>
          <h3 className="text-xl font-semibold">Pending approval</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-3">
            {pending.map(item => (
              <div key={item.id} className="p-3 bg-white rounded shadow">
                <div className="font-semibold">{item.title}</div>
                <div className="text-sm text-gray-500">{item.type} • {new Date(item.uploadedAt).toLocaleString()}</div>
                <div className="mt-2 flex gap-2">
                  {adminMode ? (
                    <>
                      <button onClick={()=>approve(item.id)} className="px-3 py-1 rounded bg-green-600 text-white">Approve</button>
                      <a className="px-3 py-1 rounded bg-gray-200" href={item.previewUrl} target="_blank" rel="noreferrer">Preview file</a>
                    </>
                  ) : (
                    <div className="text-sm text-gray-500">Waiting for admin approval</div>
                  )}
                </div>
              </div>
            ))}
            {pending.length===0 && <div className="text-sm text-gray-500">No pending items.</div>}
          </div>
        </section>

        <footer className="mt-8 text-xs text-gray-600">Note: This is a starter template. Replace demo admin password and secure your endpoints before deploying.</footer>
      </div>
    </div>
  );
}