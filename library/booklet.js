// Each side is a landscape PDF page. All instructions and labels are ASCII,
// so every character is one byte in the cross-reference table.
function bookletProof(sheets,binding,letter) {
 const w=letter?792:841.89,h=letter?612:595.28,mid=w/2;
 const faces=sheets.flat(), objects=[
  '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /Duplex /DuplexFlipShortEdge /PrintScaling /None >> >>',
  '<< /Type /Pages /Count '+faces.length+' /Kids ['+faces.map((_,i)=>(4+2*i)+' 0 R').join(' ')+'] >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'
 ];
 const ink='.08 .08 .07',orange='.82 .19 .03';
 for (const [i,face] of faces.entries()) {
  const sheet=Math.floor(i/2)+1,side=i%2?'BACK':'FRONT';
  let stream='';
  const label=(x,y,size,value,c=ink)=>{stream+=c+' rg BT /F '+size+' Tf '+x+' '+y+' Td ('+value+') Tj ET\n'};
  stream+='0.5 G 0.7 w [5 5] 0 d '+mid+' 0 m '+mid+' '+h+' l S [] 0 d\n';
  face.forEach((entry,j)=>{
   const x=mid*(j+.5),left=mid*j+26,blank=entry==='blank';
   const size=blank?52:126, labelWidth=blank?3.499:.556*entry.length;
   label(left,h-40,11,'WORKROOM   /   FOLD TEST',orange);
   label(left,h-61,12,'Sheet '+sheet+' of '+sheets.length+'   /   '+side+'   /   '+(j?'RIGHT':'LEFT'));
   stream+=ink+' RG 1 w '+left+' '+(h-77)+' m '+(left+mid-52)+' '+(h-77)+' l S\n';
   stream+=ink+' rg '+x+' '+(h-102)+' m '+(x-8)+' '+(h-114)+' l '+(x+8)+' '+(h-114)+' l f\n';
   label(x-10,h-130,10,'TOP');
   label(x-labelWidth*size/2,h/2-size*.36,size,blank?'BLANK':entry);
   label(left,47,11,binding.toUpperCase()+' SPINE   /   '+(blank?'ADDED BLANK':'ORIGINAL PAGE'));
   label(left,28,10,'Fold on the dotted line. Keep both arrows upright.');
  });
  objects.push('<< /Type /Page /Parent 2 0 R /Resources << /Font << /F 3 0 R >> >> /MediaBox [0 0 '+w+' '+h+'] /Contents '+(5+i*2)+' 0 R >>',
   '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
 }
 let pdf='%PDF-1.7\n',offsets='0000000000 65535 f \n';
 for (const [index,obj] of objects.entries()) {
  offsets+=String(pdf.length).padStart(10,'0')+' 00000 n \n';
  pdf+=(index+1)+' 0 obj\n'+obj+'\nendobj\n';
 }
 const count=objects.length+1;
 return pdf+'xref\n0 '+count+'\n'+offsets+'trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n';
}

family.find(t=>t.id==='booklet-page-pairs').draw=(input,data)=>{
 const sheets=bookletSheets({...input,pages:Number(input.pages)}),map=document.querySelector('#sheet-map');
 function add(parent,tag,text='',className=''){
  const el=document.createElement(tag);el.className=className;el.textContent=text;parent.append(el);return el;
 }
 // Read down the near half of the stack, then up the far half.
 const rtl=input.binding==='Right';
 const first=[],last=[];
 for(const [front,back] of sheets){
  first.push(front[rtl?0:1],back[rtl?1:0]);
  last.push(front[rtl?1:0],back[rtl?0:1]);
 }
 const pages=first.concat(last.reverse());
 const panel=document.createElement('section');
 panel.id='folded';panel.setAttribute('aria-label','After folding');
 if(matchMedia('(max-width:850px)').matches)document.querySelector('#result-title').after(panel);
 else document.querySelector('#quick .submit').before(panel);
 add(panel,'small','After folding');
 const book=add(panel,'div','','mini-book');
 book.setAttribute('aria-hidden','true');
 const controls=add(panel,'div','','leaf-nav');
 const left=add(controls,'button','←'),position=add(controls,'span'),right=add(controls,'button','→');
 const readout=add(panel,'span','','sr');readout.setAttribute('role','status');
 let spread=0;
 function turn(step){
  const count=pages.length/2;
  spread=(spread+step+count)%count;
  const pair=spread?[pages[2*spread-1],pages[2*spread]]:[pages.at(-1),pages[0]];
  if(rtl)pair.reverse();
  book.replaceChildren();
  for(const page of pair)add(book,'b',page,page==='blank'?'leaf-blank':spread?'':'cover');
  position.textContent=spread?'Inside '+spread+' of '+(count-1):'Outside covers';
  readout.textContent=position.textContent+'. Left page '+pair[0]+'. Right page '+pair[1]+'.';
 }
 for(const [button,step] of [[left,rtl?1:-1],[right,rtl?-1:1]]){
  button.type='button';button.setAttribute('aria-label',step===1?'Next spread':'Previous spread');
  button.onclick=()=>turn(step);
 }
 turn(0);
 const stats=add(map,'div','','sheet-stats');
 for(const [key,value] of [['Sheets',sheets.length],['Blanks',data['Blank pages to add']],['Positions',sheets.length*4]]){
  const stat=add(stats,'div');add(stat,'small',key);add(stat,'strong',value);
 }
 const holder=add(map,'div');
 if(sheets.length>6){
  holder.className='many-sheets';holder.tabIndex=0;
  holder.setAttribute('role','region');holder.setAttribute('aria-label','All sheets, scroll for more');
 }
 const table=add(holder,'table','','imposition');
 add(table,'caption',input.binding+' spine  /  Outside to centre');
 const head=table.createTHead().insertRow(),rows=table.createTBody();
 for(const label of ['Sheet','Front','Back'])add(head,'th',label).scope='col';
 for(const [i,sheet] of sheets.entries()){
  const row=rows.insertRow();
  add(row,'th',String(i+1)).scope='row';
  for(const face of sheet){
   const pair=add(row.insertCell(),'div','','paper-face');
   face.forEach((page,j)=>{
    const cell=add(pair,'span',page,page==='blank'?'empty-page':page==='1'?'first-page':'');
    cell.prepend(Object.assign(document.createElement('span'),{className:'sr',textContent:j?'Right page ':'Left page '}));
   });
  }
 }
 const proof=add(map,'div','','paper-test');
 const select=add(proof,'select');select.setAttribute('aria-label','Proof paper size');
 select.add(new Option('A4','a4'));select.add(new Option('US Letter','letter'));
 const save=add(proof,'button','Save fold test PDF ↓','solid');
 save.type='button';
 save.onclick=()=>{
  const pdf=bookletProof(sheets,input.binding,select.value==='letter');
  const address=URL.createObjectURL(new Blob([pdf],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=address;a.download='fold-test-'+input.pages+'-'+input.binding.toLowerCase()+'-'+select.value+'.pdf';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(address),15000);
 };
 add(map,'p','The PDF has '+(sheets.length*2)+' numbered sides. Print the first two sides on one sheet, landscape, double-sided. Try flipping on the short edge. Leave booklet mode off.','fold-note');
 const finish=sheets.length===1?'Fold on the dotted line and check page 1.':'Fold each sheet and tuck sheet 2 inside sheet 1, continuing in order.';
 add(map,'p','Both arrows should point up. '+finish,'fold-note');
};
