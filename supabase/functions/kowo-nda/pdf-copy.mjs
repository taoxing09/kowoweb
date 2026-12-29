import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export async function makeCopy(source,evidence) {
  const original=await PDFDocument.load(source);
  const pdf=await PDFDocument.create();
  for(const page of await pdf.copyPages(original,original.getPageIndices()))pdf.addPage(page);
  const font=await pdf.embedFont(StandardFonts.Helvetica);
  let page=pdf.addPage([595,842]), y=790;
  const en=evidence.language==='en';
  const labels=en?{id:'Reference',name:'Declared signer',email:'Verified email',organisation:'Organisation',position:'Position',reason:'Purpose',resource:'Requested document',language:'Language',consent_text:'Recorded consent',agreement_path:'Original agreement SHA-256',resource_path:'Requested document SHA-256',verified_at:'Email verification (UTC)',signed_at:'Signature (UTC)'}:{id:'Référence',name:'Signataire déclaré',email:'E-mail vérifié',organisation:'Organisation',position:'Fonction',reason:'Motif',resource:'Dossier demandé',language:'Langue',consent_text:'Consentement exprimé',agreement_path:'Empreinte SHA-256 de l’accord',resource_path:'Empreinte SHA-256 du dossier',verified_at:'Vérification de l’e-mail (UTC)',signed_at:'Signature (UTC)'};
  const bold=await pdf.embedFont(StandardFonts.HelveticaBold);
  page.drawText('KOWO / NDA',{x:48,y,size:12,font:bold,color:rgb(.08,.27,.19)});y-=32;
  page.drawText(en?'Electronic signature record':'Trace de signature électronique',{x:48,y,size:20,font:bold,color:rgb(.08,.27,.19)});y-=36;
  const rows=[...Object.entries(labels).filter(([field])=>evidence[field]!=null).map(([field,label])=>`${label}: ${field.endsWith('_path')?evidence[field].split('/').at(-1):evidence[field]}`),en?'Exact original and full UTF-8 record attached.':'Original exact et trace UTF-8 joints au PDF.'];
  for(const row of rows){
    // WinAnsi is limited; the embedded UTF-8 JSON retains every original character.
    const text=Array.from(row).map(ch=>{try{font.encodeText(ch);return ch;}catch{return '?';}}).join('');
    let line='';
    for(const ch of text){
      if(font.widthOfTextAtSize(line+ch,11)>500){if(y<60){page=pdf.addPage([595,842]);y=790;}page.drawText(line,{x:48,y,size:11,font});y-=17;line='';}line+=ch;
    }
    if(y<60){page=pdf.addPage([595,842]);y=790;}
    if(line)page.drawText(line,{x:48,y,size:11,font});y-=23;
  }
  await pdf.attach(source,'accord-original.pdf',{mimeType:'application/pdf'});
  await pdf.attach(new TextEncoder().encode(JSON.stringify(evidence,null,2)),'trace-kowo.json',{mimeType:'application/json'});
  return await pdf.save();
}
