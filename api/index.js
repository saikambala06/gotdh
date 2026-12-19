const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');
const connectDB = require('../utils/db');

const authRoutes = require('../routes/auth');
const jobRoutes = require('../routes/jobs');
const resumeRoutes = require('../routes/resumes');
const accountRoutes = require('../routes/account');

const app = express();

// Web requests are same-origin. Chrome service workers use bearer tokens.
app.use(cors({origin:/^chrome-extension:\/\/[a-p]{32}$/}));
app.use('/api', (req,res,next)=>{res.set('Cache-Control','private, no-store');next()});
app.use(express.json({limit:'2mb'}));
app.use(cookieParser());

// Ensure DB connection before handling API requests only (skip static files)
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    res.status(500).json({ error: 'Database connection failed. Please try again shortly.' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/account', accountRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.get('/dashboard', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'dashboard.html')));
app.get('/tracker', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'tracker.html')));
app.get('/resumes', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'resumes.html')));
app.get('/studio', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'studio.html')));
app.get('/account', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'account.html')));
app.get('/parse-resume', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'parse-resume.html')));


// Serve static frontend (used for local dev; Vercel serves /public directly)
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use((err,req,res,next)=>{
  if(res.headersSent) return next(err);
  res.status(err.status || 500).json({error:err.status===413?'Request too large.':'Could not process request.'});
});
module.exports = app;
