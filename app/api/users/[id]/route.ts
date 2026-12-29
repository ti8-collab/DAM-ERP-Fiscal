import { NextRequest, NextResponse } from "next/server";
import { countActiveAdmins, deactivateUser, getUserRecord, updateUser, type AccessLevel } from "@/lib/db";
import { canManageUsers, getSessionUser, hasValidOrigin, isAdmin } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, context: Context) {
  if (!canManageUsers(request)) return NextResponse.json({error:"Apenas administradores e supervisores podem alterar contas."},{status:403});
  if (!hasValidOrigin(request)) return NextResponse.json({error:"Origem não autorizada."},{status:403});
  try {
    const {id}=await context.params;
    const current=getUserRecord(id);
    if(!current) return NextResponse.json({error:"Usuário não encontrado."},{status:404});
    const body=await request.json();
    const accessLevel=String(body?.accessLevel||"") as AccessLevel;
    if (!isAdmin(request) && (current.access_level === "admin" || current.access_level === "supervisor" || accessLevel === "admin" || accessLevel === "supervisor")) {
      return NextResponse.json({error:"Supervisores não podem alterar contas administrativas nem conceder nível de Supervisor ou Administrador."},{status:403});
    }
    if(current.access_level==="admin" && accessLevel!=="admin" && countActiveAdmins()<=1)
      return NextResponse.json({error:"Não é possível rebaixar o último administrador ativo."},{status:409});
    const user=updateUser({id,username:String(body?.username||""),displayName:String(body?.displayName||""),accessLevel,allowPasswordChange:body?.allowPasswordChange!==false,...(body?.password?{password:String(body.password)}:{})});
    return NextResponse.json({user});
  } catch(e) {
    const message=e instanceof Error && e.message.includes("UNIQUE")?"Este nome de usuário já está em uso.":e instanceof Error?e.message:"Não foi possível atualizar a conta.";
    return NextResponse.json({error:message},{status:400});
  }
}

export async function DELETE(request: NextRequest, context: Context) {
  if (!canManageUsers(request)) return NextResponse.json({error:"Apenas administradores e supervisores podem excluir contas."},{status:403});
  if (!hasValidOrigin(request)) return NextResponse.json({error:"Origem não autorizada."},{status:403});
  try {
    const {id}=await context.params;
    const current=getUserRecord(id);
    if(!current) return NextResponse.json({error:"Usuário não encontrado."},{status:404});
    // A conta principal do sistema nunca pode ser desativada por outro usuário.
    const targetUsername = (await import("@/lib/db")).listUsers().find(user => user.id === id)?.username?.toLowerCase();
    if (targetUsername === "douglas") return NextResponse.json({error:"A conta principal douglas é protegida e não pode ser excluída ou desativada."},{status:409});
    const actor=getSessionUser(request);
    if(actor?.id===id) return NextResponse.json({error:"Você não pode excluir a própria conta enquanto estiver conectado."},{status:409});
    if (!isAdmin(request) && (current.access_level === "admin" || current.access_level === "supervisor")) {
      return NextResponse.json({error:"Supervisores só podem excluir contas de Gestores de fretes e Consulta."},{status:403});
    }
    if(current.access_level==="admin" && countActiveAdmins()<=1) return NextResponse.json({error:"Não é possível excluir o último administrador ativo."},{status:409});
    deactivateUser(id);
    return NextResponse.json({ok:true});
  } catch {
    return NextResponse.json({error:"Não foi possível excluir a conta."},{status:500});
  }
}
