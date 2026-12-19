const express = require('express');
const multer  = require('multer');
const Resume  = require('../models/Resume');
const User    = require('../models/User');
const requireAuth = require('../middleware/auth');
const studio=require("../utils/studio");

const { generateCoverLetterWithAI } = require('../utils/aiResumeParser');
const {parseResumeText} = require('../utils/resumeParser');
const extractUploadedResumeText = require('../utils/extract');
const local = require('../utils/localMatch');
const providers=require('../utils/providers');
const exportsEngine = require('../utils/document');


const router = express.Router();
router.use(requireAuth);

router.get('/ai-status',(req,res)=>res.json({providers:providers.available(),routing:'groq'}));
router.post('/ai-check',async(req,res)=>res.json({results:await providers.check()}));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {fileSize: 4 * 1024 * 1024, files:1, fields:3},
  fileFilter: (_,file,cb) => /\.(pdf|docx?)$/i.test(file.originalname)
    ? cb(null,true) : cb(new Error('Choose a PDF, DOCX or DOC file.'))
});

router.post('/parse', (req, res) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'File is too large. Please upload a PDF, DOCX or DOC smaller than 4 MB.' });
      return res.status(400).json({ error: err.message || 'Could not read that file' });
    }
    if (!req.file) return res.status(400).json({ error: 'Please choose a PDF, DOCX or DOC file' });

    try {
      const text = await extractUploadedResumeText(req.file);

      if (!text || !text.trim()) {
        return res.status(422).json({
          error: "We couldn't read any text from that file. Try Build from Scratch instead."
        });
      }

      const parsed = parseResumeText(text);
      res.json({parsed,aiUsed:false,rawText:text});
    } catch (err2) {
      const message = err2?.message || 'Could not process that file.';
      res.status(422).json({ error: message });
    }
  });
});

router.post('/parse-text', (req,res) => {
  const text=req.body?.text;
  if(typeof text!=='string'||!text.trim()||text.length>300000) return res.status(400).json({error:'Paste up to 300,000 characters.'});
  res.json({parsed:parseResumeText(text),aiUsed:false,rawText:text});
});

router.post('/:id/tailor', async (req, res) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });

    const body = req.body || {};
    const jobDescription = typeof body.jobDescription === 'string' ? body.jobDescription : '';
    if (jobDescription.trim().length < 30) return res.status(400).json({ error: 'Include at least 30 characters of job details.' });
    if (jobDescription.length > 60000) return res.status(413).json({ error: 'Job description is too long. Paste the responsibilities and qualifications only.' });

    const tailoredOptions = {
      title: String(body.jobTitle || '').slice(0, 200),
      company: String(body.company || '').slice(0, 200),
      location: String(body.location || '').slice(0, 200),
      jobDescription,
      level: body.tailoringLevel,
      aiSkills:body.aiSkills,extra:body.extra, confirmed:body.confirmedSkills
    };
    res.json(await studio.build(resume.toObject(),tailoredOptions));
  } catch (err) {
    if(err.safe)return res.status(503).json({error:err.message});
    console.error('[/tailor]', err.message);
    res.status(500).json({ error: 'Could not analyze this resume and job. Try again.' });
  }
});

// ─── Generate a cover letter for a job ────────────────────────────────────────

router.post('/:id/cover-letter', async (req, res) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });

    const { jobTitle = '', company = '', jobDescription = '' } = req.body;
    if (!jobDescription.trim()) return res.status(400).json({ error: 'Job description is required' });

    const coverLetter = await generateCoverLetterWithAI(resume, jobTitle, company, jobDescription).catch(()=>local.letter(resume,jobTitle,company,jobDescription));
    res.json({ coverLetter });
  } catch (err) {
    console.error('[/cover-letter]', err.message);
    res.status(502).json({ error: `Cover letter generation failed: ${err.message}` });
  }
});

router.post('/export',async(req,res)=>{
  try{
    const {resumeData,options,format}=req.body;
    if(!resumeData||!['layout','pdf','docx'].includes(format))return res.status(400).json({error:'Choose a resume and format.'});
    const plan=exportsEngine.make(resumeData,options);
    if(format==='layout')return res.json(plan.layout);
    const bytes=await exportsEngine[format](plan);
    res.type(format==='pdf'?'application/pdf':'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    res.set('Content-Disposition','attachment; filename="Resume.'+format+'"');
    res.send(bytes);
  }catch(e){res.status(422).json({error:'Check the document length and resume fields.'})}
});

router.post('/download-pdf', async (req, res) => {
  try {
    const { resumeData = {}, customOptions = {} } = req.body || {};
    if (!resumeData || typeof resumeData !== 'object') return res.status(400).json({ error: 'resumeData is required' });
    const pdf = await exportsEngine.pdf(exportsEngine.make(resumeData,customOptions));
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="SKVK_Tailored_Resume_${Date.now()}.pdf"`,
      'Content-Length': pdf.length,
      'Cache-Control': 'no-store'
    });
    res.end(pdf);
  } catch (err) {
    console.error('[/resumes/download-pdf]', err);
    res.status(500).json({ error: 'Could not generate the resume PDF' });
  }
});

// Generate a PDF directly from a saved resume. This route is used by the
// extension so it never has to rasterize the resume with html2canvas.
router.get('/:id/download-pdf', async (req, res) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    const pdf = await exportsEngine.pdf(exportsEngine.make(resume.toObject(),{single:true}));
    if (!Buffer.isBuffer(pdf) || !pdf.subarray(0, 5).toString().startsWith('%PDF-')) {
      throw new Error('Generated PDF buffer is invalid');
    }
    res.status(200).set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename=\"SKVK_Resume_${Date.now()}.pdf\"`,
      'Content-Length': String(pdf.length),
      'Content-Encoding': 'identity',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache'
    });
    res.end(pdf);
  } catch (err) {
    console.error('[/resumes/:id/download-pdf]', err);
    res.status(500).json({ error: 'Could not generate the resume PDF' });
  }
});

// ─── CRUD ─────────────────────────────────────────────────────────────────────

router.get('/', async (req, res) => {
  try {
    const resumes = await Resume.find({ user: req.userId }).sort({ updatedAt: -1 });
    res.json({ resumes });
  } catch (err) {
    res.status(500).json({ error: 'Could not load resumes' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    res.json({ resume });
  } catch (err) {
    res.status(400).json({ error: 'Invalid resume id' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) return res.status(400).json({ error: 'Resume name is required' });

    const count = await Resume.countDocuments({ user: req.userId });

    let personal = { name: '', email: '', phone: '', location: '', linkedin: '', portfolio: '' };
    if (req.body.personal) {
      personal = { ...personal, ...req.body.personal };
    } else if (req.body.prefillFromProfile) {
      const user = await User.findById(req.userId);
      if (user) {
        personal = {
          name:      user.name      || '',
          email:     user.email     || '',
          phone:     user.phone     || '',
          location:  user.location  || '',
          linkedin:  user.linkedin  || '',
          portfolio: user.portfolio || ''
        };
      }
    }

    const listFields = ['experience', 'education', 'skills', 'skillGroups', 'projects', 'certifications', 'achievements', 'languages', 'publications'];
    const extra = {};
    listFields.forEach(key => {
      if (Array.isArray(req.body[key])) extra[key] = req.body[key];
    });

    const resume = await Resume.create({
      user: req.userId,
      title,
      isDefault: count === 0,
      personal,
      summary: req.body.summary || '',
      ...extra
    });
    res.status(201).json({ resume });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not create resume' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    if (req.body.isDefault === true) {
      if (!await Resume.exists({_id:req.params.id,user:req.userId}))return res.status(404).json({error:"Resume not found"});
      await Resume.updateMany({ user: req.userId }, { $set: { isDefault: false } });
    }

    const allowed = [
      'title', 'isDefault', 'personal', 'summary', 'experience', 'education',
      'skills', 'skillGroups', 'projects', 'certifications', 'achievements', 'languages', 'publications'
    ];
    const update = {};
    allowed.forEach(key => {
      if (req.body[key] !== undefined) update[key] = req.body[key];
    });

    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    res.json({ resume });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not update resume' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const resume = await Resume.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!resume) return res.status(404).json({ error: 'Resume not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete resume' });
  }
});

module.exports = router;
