import { NextResponse } from "next/server"; 
import { createClient } from "@/lib/supabase/server"; 
 
export async function GET( 
  _req: Request, 
  context: { params: Promise<{ id: string }> }, 
) { 
  const { id } = await context.params; 
  const supabase = await createClient(); 
 
  const { 
    data: { user }, 
    error: authError, 
  } = await supabase.auth.getUser(); 
 
  if (authError || !user) { 
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); 
  } 
 
  const { data: item, error: itemError } = await supabase 
    .from("media_items") 
    .select("id, storage_path, creator_id") 
    .eq("id", id) 
    .single(); 
 
  if (itemError || !item) { 
    return NextResponse.json({ error: "Not found" }, { status: 404 }); 
  } 
 
  if (item.creator_id !== user.id) { 
    return NextResponse.json({ error: "Forbidden" }, { status: 403 }); 
  } 
 
  const { data: signed, error: signError } = await supabase.storage 
    .from("media-private") 
    .createSignedUrl(item.storage_path, 60); 
 
  if (signError || !signed?.signedUrl) { 
    return NextResponse.json( 
      { error: "Failed to sign media" }, 
      { status: 500 }, 
    ); 
  } 
 
  return NextResponse.json({ url: signed.signedUrl, expiresIn: 60 }); 
}
