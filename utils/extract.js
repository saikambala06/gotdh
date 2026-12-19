const { normalizeDocxText } = require('./resumeParser');

async function readPdf(buffer) {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buffer), { isEvalSupported: false });
  try {
    if (pdf.numPages > 60) throw new RangeError('Resume exceeds 60 pages.');
    const rows = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const { items } = await page.getTextContent();
      let row = '', y, end;
      for (const item of items) {
        if (typeof item.str !== 'string') continue;
        const [, , , , x, top] = item.transform;
        if (row && Math.abs(top-y) > Math.max(2, item.height * .45)) {
          rows.push(row);
          row = '';
        }
        if(row && x-end>1.5)row+=x-end>Math.max(12,item.height*1.8)?'\t':' ';
        row += item.str;
        y = top;
        end = x + item.width;
        if (item.hasEOL) { rows.push(row); row = ''; }
      }
      if (row) rows.push(row);
      page.cleanup();
    }
    return rows.map(r => r.trim()).filter(r => r && !/^(?:page \d+( of \d+)?|\d+\s*\/\s*\d+)$/i.test(r)).join('\n');
  } finally { await pdf.loadingTask.destroy(); }
}

module.exports = async function extract(file) {
  const buffer = file.buffer;
  const ext = file.originalname.split('.').pop().toLowerCase();
  let text;
  try {
    if (!buffer.length) throw Error();
    if (ext === 'pdf' && buffer.subarray(0,1024).includes('%PDF-')) {
      text = await readPdf(buffer);
    } else if (ext === 'docx' && buffer.readUInt32LE(0) === 0x04034b50) {
      // Read list metadata before plain text conversion discards it.
      function plain(el){
        if(el.type==='text')return el.value;
        if(el.type==='tab')return '\t';
        if(el.type==='break')return ' ';
        const value=(el.children||[]).map(plain).join('');
        if(el.type!=='paragraph')return value;
        return (el.numbering&&!/^\s*[-•▪]/.test(value)?'• ':'')+value+'\n\n';
      }
      await require('mammoth').convertToHtml({buffer},{
        includeEmbeddedStyleMap:false,externalFileAccess:false,
        transformDocument(doc){text=normalizeDocxText(plain(doc));return {...doc,children:[]}}
      });
    } else if (ext === 'doc' && buffer.subarray(0,8).toString('hex') === 'd0cf11e0a1b11ae1') {
      const WordExtractor = require('word-extractor');
      const doc = await new WordExtractor().extract(buffer);
      text = [doc.getHeaders(),doc.getBody(),doc.getFooters()].join('\n');
    } else throw Error();
  } catch (e) {
    if (e.name === 'PasswordException') throw Error('Unlock the PDF and upload it again.');
    if (e.message === 'Resume exceeds 60 pages.') throw e;
    throw Error('Cannot read this document. Check its format, export a fresh PDF or DOCX, or paste the text.');
  }
  text = text.replace(/\r\n?/g,'\n').replace(/\0/g,'').trim();
  if (!text) throw Error('No selectable text found. Run OCR on the scan or paste the resume text.');
  if (text.length > 300000) throw Error('Please shorten the resume to 300,000 characters.');
  return text;
};
