(function(root){
 const designs={
 Classic:{font:'Crimson Text',size:10,spacing:1.25,center:true,rule:true},
 Harvard:{font:'Times New Roman',size:11,spacing:1.25,center:true,academic:true},
 "Jake's":{font:'Latin Modern Roman',size:9,spacing:1.18,center:true,rule:true,inset:10},
 Compact:{font:'Inter',size:9,spacing:1.08,center:true,compact:true},
 Mercury:{font:'Zilla Slab',size:10.5,spacing:1.20,columns:true},
 Modern:{font:'Source Sans Pro',size:8.5,spacing:1.5,accent:'234974',rule:true,modern:true}
 };
 if(typeof module==='object')module.exports=designs;else root.resumeDesigns=designs;
})(globalThis);
