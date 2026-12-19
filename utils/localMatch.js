// Offline cover-letter fallback. Uses only facts already in the resume.
const M=require("../public/js/atsScore");
function highlights(r,title,description){const {matched:focus}=M.compare(r,description);return {focus:focus.slice(0,6),evidence:(r.experience||[]).flatMap(e=>String(e.description||"").split("\n")).filter(l=>M.detect(l).some(k=>focus.includes(k))).slice(0,3)}}
function letter(resume,title,company,description) {
  const {focus,evidence}=highlights(resume,title,description);
  return ['Dear Hiring Team,','I am applying for '+(title || 'the advertised position')+(company?' at '+company:'')+'.',
    resume.summary,focus.length?'My relevant skills include '+focus.join(', ')+'.':'',
    evidence.length?'Selected work from my experience:\n'+evidence.join('\n'):'',
    'I would welcome the opportunity to discuss how this experience could support your team. Thank you for your consideration.',
    'Sincerely,\n'+(resume.personal?.name||'')].filter(Boolean).join('\n\n');
}
module.exports={letter,highlights};
