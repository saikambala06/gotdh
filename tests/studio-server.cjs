// Loopback-only fixture. Database and AI are substituted for browser testing.
const express=require('express');
const Resume=require('../models/Resume');
const auth=require.resolve('../middleware/auth');
require(auth);require.cache[auth].exports=(req,res,next)=>{req.userId='fixture';next()};
const source=new Resume({title:'Data CV',personal:{name:'Alex Example',email:'alex@example.org',phone:'+1 555 010 0123',location:'Seattle, WA'},summary:'Data engineer building reliable SQL pipelines.',skills:['Java','Python','SQL'],experience:[{company:'Example',role:'Data Engineer',startDate:'2018-01',current:true,description:'Delivered SQL reports for 15 teams.'}],education:[{degree:'Bachelor of Technology',field:'Computer Science'}]});
Resume.find=()=>({sort:()=>[source]});Resume.findOne=async()=>source;
Resume.countDocuments=async()=>1;Resume.create=async data=>new Resume(data);
const provider=require('../utils/providers');
provider.available=()=>['groq'];
provider.ask=async()=>({targetTitle:'Data Engineer III',skills:['SQL','Python'],summary:'Data engineer building reliable SQL pipelines.',edits:[]});
const app=express();app.use(express.json());app.use('/api/resumes',require('../routes/resumes'));app.use(express.static('public'));app.listen(4132,'127.0.0.1');
