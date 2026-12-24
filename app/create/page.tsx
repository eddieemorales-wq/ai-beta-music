import type { Metadata } from "next";
import { CreateForm } from "@/components/create-form";

export const metadata: Metadata = { title: "Upload/Create" };

export default function CreatePage() {
  return (
    <div className="page">
      <header className="page-head">
        <h1>Upload/Create</h1>
        <p>Sketch a track idea and keep it in this browser session. Generation stays disconnected.</p>
      </header>
      <CreateForm />
    </div>
  );
}
