// Read-only instruction-boundary scanner. Never byte-search instruction immediates.
use wasmparser::{Parser,Payload,Operator};
fn main()->Result<(),Box<dyn std::error::Error>>{
 let path=std::env::args().nth(1).ok_or("input core required")?;
 let data=std::fs::read(path)?;let mut functions=0u32;let mut rows=Vec::new();
 for payload in Parser::new(0).parse_all(&data){match payload?{
  Payload::ImportSection(s)=>{for g in s{for i in g?{let (_,i)=i?;if matches!(i.ty,wasmparser::TypeRef::Func(_)){functions+=1;}}}},
  Payload::CodeSectionEntry(body)=>{
   let mut r=body.get_operators_reader()?;let mut previous=None;
   while !r.eof(){let offset=r.original_position();let op=r.read()?;
    if matches!(op,Operator::GlobalSet{global_index:9}){
     if let Some((constant,start))=previous{if constant==1{rows.push(serde_json::json!({"function":functions,"constantOffset":start,"globalSetOffset":offset,"afterOffset":r.original_position()}));}}
    }
    previous=if let Operator::I32Const{value}=op{Some((value,offset))}else{None};
   }functions+=1;
  },_=>{}
 }}
 println!("{}",serde_json::to_string_pretty(&rows)?);Ok(())
}
