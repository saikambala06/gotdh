const express = require('express');
const Job = require('../models/Job');
const JobView = require('../models/JobView');
const requireAuth = require('../middleware/auth');
const { analyzeJobWithAI } = require('../utils/aiResumeParser');

const router = express.Router();
router.use(requireAuth);

// List all jobs for user, with optional search/status filter
router.get('/', async (req, res) => {
  try {
    const { q, status, startDate, endDate } = req.query;
    const filter = { user: req.userId };
    if (status && status !== 'All') filter.status = status;
    if (q) {
      const literal=String(q).slice(0,160).replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      filter.$or = [
        { title: { $regex: literal, $options: 'i' } },
        { company: { $regex: literal, $options: 'i' } },
        { location: { $regex: literal, $options: 'i' } }
      ];
    }
    if (startDate || endDate) {
      filter.appliedOn = {};
      if (startDate) filter.appliedOn.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.appliedOn.$lte = end;
      }
    }
    const jobs = await Job.find(filter).sort({ appliedOn: -1 });
    res.json({ jobs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not load job tracker data' });
  }
});

// Look up only the user's exact posting. Keep historical applications intact.
router.post('/posting',async(req,res)=>{
 const {jobUrl,title}=req.body;
 if(typeof jobUrl!=='string'||!/^https?:\/\//i.test(jobUrl)||typeof title!=='string'||!title.trim())return res.status(400).json({error:'Invalid posting'});
 try{
  const job=await Job.findOne({user:req.userId,jobUrl,title:title.trim()}).sort({updatedAt:-1}).select('status favorite');
  res.json({job});
 }catch{res.status(500).json({error:'Cannot check existing applications.'})}
});

// Log a "job viewed" event — called once by the browser extension each time
// it successfully parses a job posting page for a logged-in user. Deduped
// per user+URL+day so re-opening the panel or reloading the same posting
// doesn't inflate the count.
router.post('/track-view', async (req, res) => {
  try {
    const { title, company, jobUrl } = req.body || {};
    const userId = req.userId;

    if (jobUrl) {
      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);
      const existing = await JobView.findOne({ user: userId, jobUrl, viewedOn: { $gte: startOfDay } });
      if (existing) {
        return res.json({ view: existing, deduped: true });
      }
    }

    const view = await JobView.create({
      user: userId,
      title: title || '',
      company: company || '',
      jobUrl: jobUrl || ''
    });
    res.status(201).json({ view });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not log job view' });
  }
});

// Stats for dashboard overview
router.get('/stats', async (req, res) => {
  try {
    const userId = req.userId;
    const jobs = await Job.find({ user: userId,status:{$ne:'Saved'} });
    const views = await JobView.find({ user: userId });

    const counts = { Applied: 0, Interviewing: 0, Offer: 0, Rejected: 0, Archived: 0 };
    let favorites = 0;
    jobs.forEach((j) => {
      counts[j.status] = (counts[j.status] || 0) + 1;
      if (j.favorite) favorites += 1;
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const monthly = jobs.filter((j) => new Date(j.appliedOn) >= startOfMonth).length;
    const last7 = jobs.filter((j) => new Date(j.appliedOn) >= sevenDaysAgo).length;
    const viewedMonthly = views.filter((v) => new Date(v.viewedOn) >= startOfMonth).length;

    // Build a 30-day trend series
    const days = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      d.setHours(0, 0, 0, 0);
      days.push(d);
    }
    const trend = days.map((d) => {
      const next = new Date(d.getTime() + 24 * 60 * 60 * 1000);
      // Applied — jobs whose application date falls on this day.
      const count = jobs.filter((j) => {
        const ad = new Date(j.appliedOn);
        return ad >= d && ad < next;
      }).length;
      // Viewed — real job-view events logged by the browser extension each
      // time a posting was opened (see POST /track-view).
      const viewed = views.filter((v) => {
        const vd = new Date(v.viewedOn);
        return vd >= d && vd < next;
      }).length;
      return { date: d.toISOString().slice(0, 10), count, viewed };
    });

    res.json({
      total: jobs.length,
      monthly,
      last7,
      viewedMonthly,
      counts,
      favorites,
      trend
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not compute stats' });
  }
});

const Resume=require('../models/Resume');
async function capture(body,user){
 let resumeData,options={},filename;
 if(body.resumeId){
  if(!/^[a-f0-9]{24}$/i.test(String(body.resumeId)))throw Error('Invalid resume');
  const r=await Resume.findOne({_id:String(body.resumeId),user});
  if(!r)throw Error('Missing resume');
  resumeData=r.toObject();filename=r.title;
 }else if(body.resumeData){
  resumeData=body.resumeData;
  const {template,family,size,spacing}=body.options||{};
  options={template,family,size,spacing};
  filename=body.filename;
 }else return;
 if(typeof resumeData!=='object'||JSON.stringify(resumeData).length>400000)throw Error('Invalid document');
 const {layout}=require('../utils/document').make(resumeData,options);
 return {resumeData,options:{...options,template:layout.template},filename:String(filename||'Resume').slice(0,200),savedAt:new Date()};
}
router.get('/:id/resume',async(req,res)=>{
 try{
  const job=await Job.findOne({_id:req.params.id,user:req.userId}).select('+resumeUsed');
  if(!job)return res.status(404).json({error:'Job not found'});
  res.set('Cache-Control','private, no-store').json({snapshot:job.resumeUsed||null});
 }catch{res.status(400).json({error:'Cannot read the saved resume.'})}
});
router.get('/:id', async (req, res) => {
  try {
    const job = await Job.findOne({ _id: req.params.id, user: req.userId });
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ job });
  } catch (err) {
    res.status(400).json({ error: 'Invalid job id' });
  }
});

router.post('/', async (req, res) => {
  try {
    const body = req.body;
    if (!body.title || !body.company) {
      return res.status(400).json({ error: 'Job title and company are required' });
    }
    let resumeUsed;
    try{resumeUsed=await capture(body,req.userId)}catch{return res.status(400).json({error:'Check the selected resume and try again.'})}
    const job = await Job.create({
      resumeUsed,postingHighlights:body.postingHighlights,postingQualifications:body.postingQualifications,workMode:body.workMode,employmentType:body.employmentType,
      user: req.userId,
      title: body.title,
      company: body.company,
      location: body.location || '',
      salary: body.salary || '',
      status: body.status || 'Applied',
      favorite: !!body.favorite,
      source: body.source || '',
      jobUrl: /^https?:\/\//i.test(body.jobUrl) ? body.jobUrl : '',
      notes: body.notes || '',
      skills: Array.isArray(body.skills) ? body.skills : [],
      appliedOn: body.appliedOn ? new Date(body.appliedOn) : new Date()
    });
    res.status(201).json({ job });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not add job application' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const fields=['postingHighlights','postingQualifications','workMode','employmentType','title','company','location','salary','status','favorite','source','jobUrl','notes','skills','appliedOn'];
    const patch=Object.fromEntries(fields.filter(k=>req.body[k]!==undefined).map(k=>[k,req.body[k]]));
    try{
      const snapshot=await capture(req.body,req.userId);
      if(snapshot)patch.resumeUsed=snapshot;
    }catch{return res.status(400).json({error:'Cannot attach this resume.'})}
    if(patch.status==='Applied'&&!patch.appliedOn){
      const old=await Job.findOne({_id:req.params.id,user:req.userId});
      if(old?.status==='Saved')patch.appliedOn=new Date();
    }
    if(patch.jobUrl && !/^https?:\/\//i.test(patch.jobUrl)) return res.status(400).json({error:'Use an HTTP or HTTPS job URL.'});
    const job = await Job.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: patch },
      { new: true, runValidators: true }
    );
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ job });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Could not update job application' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const job = await Job.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!job) return res.status(404).json({ error: 'Job not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Could not delete job application' });
  }
});

// AI-powered analysis of a job posting's skills / qualifications / highlights.
router.post('/analyze', async (req, res) => {
  try {
    const { jobTitle = '', company = '', jobDescription = '' } = req.body;
    if (typeof jobDescription!=="string"||jobDescription.length>70000||!jobDescription.trim()) return res.status(400).json({ error: 'Job description is required' });

    const analysis = await analyzeJobWithAI(jobTitle, company, jobDescription,req.body.metadata);
    if(!analysis)return res.status(422).json({error:'No verifiable posting content found.'});
    res.json({ analysis });
  } catch (err) {
    console.error('[/jobs/analyze]', err.message);
    res.status(502).json({ error:err.safe?err.message:'AI job analysis failed. Retry the posting.' });
  }
});

module.exports = router;
