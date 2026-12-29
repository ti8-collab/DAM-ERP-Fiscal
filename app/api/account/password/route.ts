import { NextRequest, NextResponse } from "next/server";
import { changeOwnPassword } from "@/lib/db";
import { getSessionUser, hasValidOrigin } from "@/lib/auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request:NextRequest){
 const user=getSessionUser(request);
 if(!user)return NextResponse.json({error:"Não autorizado."},{status:401});
 return NextResponse.json({allowed:user.allowPasswordChange,accessLevel:user.accessLevel,displayName:user.displayName,username:user.username}, { headers: { "Cache-Control": "no-store, private" } });
}
export async function PATCH(request:NextRequest){
 if(!hasValidOrigin(request))return NextResponse.json({error:"Origem não autorizada."},{status:403});
 const user=getSessionUser(request);
 if(!user)return NextResponse.json({error:"Sessão expirada."},{status:401});
 try{
  const body=await request.json();
  changeOwnPassword(user.id,String(body?.currentPassword??""),String(body?.newPassword??""));
  const response=NextResponse.json({ok:true});
  response.cookies.set({name:"dam_erp_session",value:"",httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"strict",path:"/",maxAge:0});
  return response;
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Não foi possível alterar a senha."},{status:400});}
}
