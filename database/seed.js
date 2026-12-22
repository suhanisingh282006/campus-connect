// ==========================================================
// database/seed.js — ABESEC Campus Connect Seed Script
// Ye script run karne par:
// 1. Default Admin (admin@abes.ac.in / Admin@123) create hota hai
// 2. Demo Student (student@abes.ac.in / Student@123) create hota hai
// 3. Saare 27 real ABESEC clubs, chapters & societies seed hote hain
// 4. 9 Upcoming + 12 Previous authentic ABESEC events seed hote hain
// 5. Demo student ke liye 2 sample memberships + 1 QR ticket seed hota hai
//
// Script idempotent hai: dobara run karne par duplicates nahi banenge.
// ==========================================================

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const QRCode = require('qrcode');
const db = require('./db');

const SALT_ROUNDS = 10;

// ==================== 1. ALL 27 REAL ABESEC CLUBS ====================
const clubsData = [
  // ---------- A. TECHNICAL & ENTREPRENEURSHIP CLUBS (13) ----------
  {
    name: 'ABES ACM Student Chapter & ACM-W Chapter',
    slug: 'abes-acm-student-chapter',
    tagline: 'Promoting Computing Excellence, Competitive Programming & Leadership',
    category: 'Technical',
    description:
      'The official ABES Engineering College chapters of ACM and ACM-W, fostering excellence in computing, competitive programming, algorithmic thinking, and women-in-tech leadership through flagship hackathons like SAH and ACPC.',
    interest_tags: 'coding,algorithms,ai-ml,development',
    faculty_coordinator:
      'Prof. (Dr.) Pankaj Kumar Sharma (Convener), Ms. Laxmi Saraswat, Ms. Disha Mohini Pathak',
    student_head: 'Keshavendra (Chair, ACM) & Kunika Premi (Chair, ACM-W)',
    core_team: [
      { name: 'Kshitiz Shrivastava', role: 'Vice Chair' },
      { name: 'Harsh Raj', role: 'Secretary' },
      { name: 'Aditya Joshi', role: 'Treasurer' },
      { name: 'Kunal Rana', role: 'Web Master' },
      { name: 'Parshvi Jain', role: 'Vice Chair ACM-W' },
      { name: 'Ishita Banshiwal', role: 'Vice Chair ACM-W' }
    ],
    contact_email: '',
    website_url: 'https://abes.acm.org',
    instagram_url: 'https://www.instagram.com/acm_abesec/',
    linkedin_url: 'https://www.linkedin.com/company/acm-w-abesec/',
    other_platforms: [
      {
        platform: 'Official ABESEC Page',
        url: 'https://www.abes.ac.in/ABES%20ACM%20Student%20Chapter%20&%20ABES%20ACM-W%20Chapter.html'
      },
      { platform: 'Discord', url: 'https://discord.com/invite/5mvTytHu' }
    ],
    recruitment_info: 'Annual recruitment drive "Navrohan" (Form + 2 Interview Rounds)',
    achievements: [
      'Hosts flagship Smart ABES Hackathon (SAH) and ACPC collegiate contest',
      'Active ACM & ACM-W dual chapter supporting inclusive computing culture'
    ]
  },
  {
    name: 'GDG on Campus ABESEC',
    slug: 'gdg-on-campus-abesec',
    tagline: 'Connect. Learn. Grow. — Google Developer Community at ABESEC',
    category: 'Technical',
    description:
      'Google Developer Groups (GDG) on Campus ABESEC connects student developers to learn Google technologies, web/cloud/AI development, and UI/UX through hands-on workshops, study jams, and hackathons. Public handle: @GDG.abesec.',
    interest_tags: 'coding,development,design,ai-ml',
    faculty_coordinator: 'CSE Department Faculty Advisor (Update via Admin)',
    student_head: 'Core Organizers & Office Bearers (Arya Schwetank, Ayush Jain, Kshitiz Srivastav)',
    core_team: [
      { name: 'Arya Schwetank', role: 'Core Organizer / Office Bearer' },
      { name: 'Ayush Jain', role: 'Core Organizer / Office Bearer' },
      { name: 'Kshitiz Srivastav', role: 'Core Organizer / Office Bearer' },
      { name: 'Prakhar Tiwari', role: 'Core Team' },
      { name: 'Deepanshu Kaushik', role: 'Core Team' },
      { name: 'Riya Jaiswal', role: 'Core Team' },
      { name: 'Vivek Yadav', role: 'Production Lead' }
    ],
    contact_email: '',
    website_url: 'https://gdgabesec.vercel.app/',
    instagram_url: 'https://linktr.ee/GDGabes',
    linkedin_url: 'https://linktr.ee/GDGabes',
    other_platforms: [
      { platform: 'Commudle', url: 'https://www.commudle.com/communities/gdg-abesec' },
      {
        platform: 'Official ABESEC Page',
        url: 'https://www.abes.ac.in/Google%20Developer%20Groups%20on%20Campus.html'
      },
      { platform: 'Legacy GDSC Portal', url: 'https://abesec-gdsc.netlify.app/' },
      { platform: 'Linktree (@GDG.abesec)', url: 'https://linktr.ee/GDGabes' }
    ],
    recruitment_info: 'Form + Domain Task + Non-Eliminatory Coding Round + Personal Interview',
    achievements: [
      'Organized Tech Winter Break 2.0 and Mind The Gap 2.0 (UI/UX & Web3 Workshop)',
      'Active Commudle developer community for ABESEC builders'
    ]
  },
  {
    name: 'CodeChef ABESEC Chapter',
    slug: 'codechef-abesec-chapter',
    tagline: 'Code. Colab. Conquer. — Part of the Elixir Trio',
    category: 'Technical',
    description:
      'The official CodeChef Campus Chapter at ABESEC and part of the Elixir Trio. Focuses on competitive programming, DSA mastery, collaborative learning, and flagship coding tournaments like COC (Harry Potter House Coding Cup).',
    interest_tags: 'coding,algorithms,development,design',
    faculty_coordinator: 'Ms. Shweta Singh',
    student_head: 'Vidhi Gandhi (President)',
    core_team: [
      { name: 'Lavish Agarwal', role: 'Vice President' },
      { name: 'Rohit Bhardwaj', role: 'Vice President' },
      { name: 'Deepanshu Kaushik', role: 'Elixir Lead' },
      { name: 'Anvesh Srivastava', role: 'Elixir Lead' },
      { name: 'Sakshi Vishnoi', role: 'Graphics Lead' }
    ],
    contact_email: '',
    website_url: 'https://solo.to/abeseccodechef',
    instagram_url: 'https://www.instagram.com/abesec.codechef/',
    linkedin_url: 'https://www.linkedin.com/company/abesec-codechef',
    other_platforms: [
      { platform: 'Official ABESEC Page', url: 'https://www.abes.ac.in/CodeChef.html' },
      { platform: 'Discord', url: 'https://discord.gg/Y5tyqdRBeQ' },
      { platform: 'Telegram', url: 'https://t.me/abeseccodechef' },
      { platform: 'Elixir GitHub', url: 'https://github.com/Elixir-ABESEC' }
    ],
    recruitment_info: 'Annual 2nd-year recruitment (Form-based task + Panel Interview)',
    achievements: [
      'Part of the collaborative Elixir Trio tech community at ABESEC',
      'Flagship event: COC 3.0 (Harry Potter House Coding Cup)'
    ]
  },
  {
    name: 'GeeksforGeeks (GFG) ABESEC Chapter',
    slug: 'gfg-abesec-chapter',
    tagline: 'Learn Together & Achieve Together — Part of the Elixir Community',
    category: 'Technical',
    description:
      'Student chapter of GeeksforGeeks at ABESEC working under the Elixir Community umbrella to organize coding sprints, DSA study groups, interview prep sessions, and peer-learning workshops.',
    interest_tags: 'coding,algorithms,development',
    faculty_coordinator: 'CSE Department Coordinator (Update via Admin)',
    student_head: 'GFG Campus Mantri / Chapter Lead (Update via Admin)',
    core_team: [],
    contact_email: 'elixir.abesec@gmail.com',
    website_url: 'https://solo.to/abesecgfg',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [
      { platform: 'Elixir Portal', url: 'https://elixir2020.web.app' },
      { platform: 'Elixir GitHub', url: 'https://github.com/Elixir-ABESEC' }
    ],
    recruitment_info: 'Annual recruitment coordinated via Elixir community portal (Update via Admin)',
    achievements: [
      'Part of the Elixir open-source and competitive programming community at ABESEC'
    ]
  },
  {
    name: 'DataVerse — DS & AI Club',
    slug: 'dataverse-ds-ai-club',
    tagline: 'Cultivating a Peer-to-Peer Learning Culture in Data Science & AI',
    category: 'Technical',
    description:
      'ABESEC’s dedicated Data Science and Artificial Intelligence club helping students explore machine learning, data analytics, generative AI, and competitive datathons through peer-led sessions and Hackoverse.',
    interest_tags: 'ai-ml,coding,data-science',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: 'dataverse@abes.ac.in',
    website_url: 'https://www.abes.ac.in/DataVerse.html',
    instagram_url: 'https://www.instagram.com/dataverse.abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Held every September post-Datathon (Domain tasks + Evaluation, ~30 intake)',
    achievements: [
      'Runs annual Datathon and flagship Hackoverse hackathon series'
    ]
  },
  {
    name: 'BitGuild — Coding Club',
    slug: 'bitguild-coding-club',
    tagline: 'We Code, We Create, We Develop.',
    category: 'Technical',
    description:
      'A student-driven coding collective focused on software development, DSA bootcamps, UI/design, production, and collaborative project building across ABESEC.',
    interest_tags: 'coding,development,design',
    faculty_coordinator: 'Ms. Malvika Gupta',
    student_head: 'Ayush Jain (General Secretary)',
    core_team: [
      { name: 'Ramyak Jain', role: 'Joint Secretary' },
      { name: 'Anjali Prajapati', role: 'Treasurer' }
    ],
    contact_email: 'info.bitguild@abes.ac.in',
    website_url: 'https://www.abes.ac.in/BitGuild.html',
    instagram_url: 'https://www.instagram.com/bitguild.abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info:
      'Held online every September across Technical, Events, Production, Outreach & Documentation',
    achievements: [
      'Conducts annual Coding Championship & DSA Bootcamp for campus coders'
    ]
  },
  {
    name: 'Software Development Club (SDC)',
    slug: 'software-development-club-sdc',
    tagline: 'Building Innovative Software Solutions & Top Competitive Programmers',
    category: 'Technical',
    description:
      'SDC empowers students to design real-world full-stack applications, contribute to impactful software builds, and sharpen algorithmic problem-solving through hackathons like HCLxABESEC.',
    interest_tags: 'coding,development,algorithms',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/SDC.html',
    instagram_url: 'https://www.instagram.com/softwaredev.abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info:
      'Domain-specific tasks & evaluations for 1st/2nd year students (~30 annual intake)',
    achievements: [
      'Hosted industry-backed HCLxABESEC Hackathon'
    ]
  },
  {
    name: 'Technovation — The Networking Club',
    slug: 'technovation-networking-club',
    tagline: 'Connect. Secure. Innovate.',
    category: 'Technical',
    description:
      'Dedicated to computer networking, cybersecurity fundamentals, cloud infrastructure, and practical workshops that prepare students for secure systems engineering.',
    interest_tags: 'coding,networking,cybersecurity',
    faculty_coordinator: 'Ms. Babli Kumari',
    student_head: 'Vedansh Srivastava (General Secretary)',
    core_team: [
      { name: 'Mudit Kumar Singh', role: 'Joint Secretary' },
      { name: 'Ayushmaan Singh', role: 'Treasurer' }
    ],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/Technovation.html',
    instagram_url: 'https://www.instagram.com/technovationabes/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Annual online recruitment at end of June (~35 members)',
    achievements: []
  },
  {
    name: 'Drones and Robotics Club',
    slug: 'drones-and-robotics-club',
    tagline: 'Exploring the Sky, Advancing Robotics',
    category: 'Technical',
    description:
      'Hands-on hardware and robotics society at ABESEC where students build autonomous bots, UAV drones, IoT prototypes, and compete in Robo Hack hardware hackathons.',
    interest_tags: 'robotics,hardware,coding',
    faculty_coordinator: 'Ms. Unnati Mehta',
    student_head: 'Vishal (General Secretary)',
    core_team: [
      { name: 'Ayush Tyagi', role: 'Joint Secretary' },
      { name: 'Shreya Vishwakarma', role: 'Treasurer' }
    ],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/drone-and-robotics.html',
    instagram_url: 'https://www.instagram.com/drones.robotics.abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info:
      'Online recruitment at end of September across Technical, R&D, Events, PR & Social Media',
    achievements: [
      'Organizes Robo Hack hardware hackathon in the Robotics Lab'
    ]
  },
  {
    name: 'Arcade — AR/VR and E-Gaming Club',
    slug: 'arcade-ar-vr-gaming-club',
    tagline: 'Where Innovation Meets Imagination',
    category: 'Technical',
    description:
      'ABESEC’s AR/VR, game development, and e-gaming community uniting creators, 3D designers, developers, and esports enthusiasts through immersive events like Build-a-World.',
    interest_tags: 'gaming,ar-vr,development,design',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'Vandana Gupta (Student Coordinator) & Core Team',
    core_team: [{ name: 'Vandana Gupta', role: 'Student Coordinator' }],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/arcade.html',
    instagram_url: 'https://www.instagram.com/arcade.abesec/',
    linkedin_url: '',
    other_platforms: [{ platform: 'Linktree', url: 'https://linktr.ee/arvr.abesec' }],
    recruitment_info: 'Held online every November (~30 members)',
    achievements: [
      'Flagship event: Build-a-World AR/VR Hackathon'
    ]
  },
  {
    name: 'Auto Innovator Club',
    slug: 'auto-innovator-club',
    tagline: 'Driving Automotive Design, Prototyping & Mobility Innovation',
    category: 'Technical',
    description:
      'Technical automotive club encouraging students interested in mechanical design, prototyping, electric mobility, and engineering innovation.',
    interest_tags: 'robotics,hardware,automotive',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/technical-clubs.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'TBD (Update via Admin)',
    achievements: []
  },
  {
    name: 'Enigma Programming Club',
    slug: 'enigma-programming-club',
    tagline: 'Campus Competitive Programming & Problem-Solving Collective',
    category: 'Technical',
    description:
      'A focused competitive programming and algorithmic problem-solving collective at ABESEC dedicated to regular practice contests and coding culture.',
    interest_tags: 'coding,algorithms',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: '',
    instagram_url: 'https://www.instagram.com/enigma_abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'TBD (Update via Admin)',
    achievements: []
  },
  {
    name: 'E-Cell ABESEC (Entrepreneurship Cell)',
    slug: 'e-cell-abesec',
    tagline: 'Building Right Attitude to Lead',
    category: 'Technical',
    description:
      'The Entrepreneurship Cell of ABESEC nurtures startup founders, product thinkers, and student leaders through E-Summit, Pitch Arena, Illuminate workshops, and NEC IIT Bombay initiatives.',
    interest_tags: 'entrepreneurship,management,design,development',
    faculty_coordinator: 'Mr. Mahendra Kumar Gupta (Faculty Mentor)',
    student_head: 'TBD (Update via Admin)',
    core_team: [
      { name: 'Mr. Sarvesh Gautam', role: 'Alumni/Founding Mentor (Founder)' },
      { name: 'Mr. Prabhansh Tripathi', role: 'Alumni Mentor (Former President)' }
    ],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/ecell/',
    instagram_url: 'https://www.instagram.com/ecell_abesec/',
    linkedin_url: '',
    other_platforms: [
      { platform: 'E-Cell Web v2', url: 'https://ecell-web-v2.vercel.app/' },
      { platform: 'Linktree', url: 'https://linktr.ee/ECELL_UNOFFICIAL' }
    ],
    recruitment_info: 'Annual campus recruitment (Update via Admin)',
    achievements: [
      'National Entrepreneurship Challenge (NEC) IIT Bombay recognition',
      'State-Level Innovation & Entrepreneurship Jeopardy Winner'
    ]
  },

  // ---------- B. CULTURAL, LITERARY & MEDIA CLUBS (7) ----------
  {
    name: 'Kalakrit — The Cultural Club',
    slug: 'kalakrit-cultural-club',
    tagline: 'Official Cultural Hub — Dance, Music & Fashion Collectives',
    category: 'Cultural',
    description:
      'The official cultural umbrella club of ABESEC uniting campus dance crews, music bands, and fashion teams. Also drives flagship campus celebrations like Genero. Additional handle: @ccabes.',
    interest_tags: 'dance,music,fashion,cultural',
    faculty_coordinator: 'Ms. Shweta Singh (Faculty Counselor)',
    student_head: 'Parnika Rana (General Secretary)',
    core_team: [
      { name: 'Kunal Rana', role: 'Joint Secretary' },
      { name: 'Lakshita Shekhawat', role: 'Treasurer' }
    ],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/kalakrit.html',
    instagram_url: 'https://www.instagram.com/kalakrit.abes/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Individual auditions for Dance, Music, and Fashion groups every August',
    achievements: [
      'Leads annual cultural celebrations including Genero at ABESEC Main Stage'
    ]
  },
  {
    name: 'Samvaad — Theatre & Drama Group',
    slug: 'samvaad-theatre-drama-group',
    tagline: "Let's Bring Out the Actor in You",
    category: 'Cultural',
    description:
      'ABESEC’s premier theatre and dramatics society celebrating stage plays, street theatre (Nukkad Natak), scriptwriting, and expressive storytelling.',
    interest_tags: 'drama,literature,cultural',
    faculty_coordinator: 'Ms. Mokshi Juyal (mokshi.juyal@abes.ac.in)',
    student_head: 'Anirudh Chanana (General Secretary)',
    core_team: [
      { name: 'Khushi Chaudhary', role: 'Joint Secretary' },
      { name: 'Vaibhav Kaushik', role: 'Treasurer' }
    ],
    contact_email: 'mokshi.juyal@abes.ac.in',
    website_url: 'https://www.abes.ac.in/samvaad.html',
    instagram_url: 'https://www.instagram.com/samvaadwithus/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Annual stage & acting auditions (Update via Admin)',
    achievements: [
      'MoU with Treasure Art Association for 26-day professional Theatre Workshop'
    ]
  },
  {
    name: 'Minerva — Literary Society',
    slug: 'minerva-literary-society',
    tagline: 'Nurturing Interpersonal Communication Through Literary Excellence',
    category: 'Cultural',
    description:
      'The literary society of ABESEC championing debating, poetry slams, creative writing, quizzing, and public speaking across campus.',
    interest_tags: 'literature,debating,writing',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'Harshit Saxena (Joint Secretary) & Anushka Shukla (Treasurer)',
    core_team: [
      { name: 'Harshit Saxena', role: 'Joint Secretary' },
      { name: 'Anushka Shukla', role: 'Treasurer' }
    ],
    contact_email: 'minerva.club@abes.ac.in',
    website_url: 'https://www.abes.ac.in/minerva.html',
    instagram_url: 'https://www.instagram.com/abesec.litsoc/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'TBD (Update via Admin)',
    achievements: [
      'Hosts flagship Fortify Debate & Poetry Slam competitions'
    ]
  },
  {
    name: 'Picturesque — Photography & Cinematography Club',
    slug: 'picturesque-photography-club',
    tagline: "Capturing Life's Moments, One Frame at a Time",
    category: 'Cultural',
    description:
      'The official photography, editing, and cinematography club documenting campus memories, fests, portraits, and visual storytelling through events like Picaavli & PixelScape.',
    interest_tags: 'photography,design,cinematography',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/picturesque.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Portfolio/photograph submission + Audition & Core Team Interview',
    achievements: [
      'Organizes Picaavli & PixelScape visual storytelling showcases'
    ]
  },
  {
    name: 'Creative-U — Creative Arts & Youth Tourism Club',
    slug: 'creative-u-arts-tourism-club',
    tagline: 'Where Every Stroke of the Brush Tells a Story',
    category: 'Cultural',
    description:
      'Celebrates fine arts, sketching, craft, design, music, dance, photography, and youth tourism experiences across ABESEC.',
    interest_tags: 'design,dance,music,art,photography',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/creative-u.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Annual June–July art/craft/talent showcase + personal interviews',
    achievements: []
  },
  {
    name: 'Model United Nations (MUN) Society — ABESEC',
    slug: 'abesec-mun-society',
    tagline: 'Bridging the Gap Between Ideas and Action',
    category: 'Cultural',
    description:
      'Develops diplomacy, global policy research, structured debate, and leadership through mock United Nations conferences and inter-college delegations.',
    interest_tags: 'literature,debating,diplomacy',
    faculty_coordinator: 'Mr. Ankit Kumar (ankitkumar@abes.ac.in)',
    student_head: 'Annushkaa Shukla (President)',
    core_team: [
      { name: 'Harshit Saxena', role: 'Vice President' },
      { name: 'Gaurav Malik', role: 'Club Mentor' }
    ],
    contact_email: 'ankitkumar@abes.ac.in',
    website_url: 'https://www.abes.ac.in/mun.html',
    instagram_url: 'https://www.instagram.com/abesec.mun/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Annual delegate & executive board selections (Update via Admin)',
    achievements: [
      'Hosts annual ABESEC MUN Conference'
    ]
  },
  {
    name: 'Aagaz — College Publication & Magazine Club',
    slug: 'aagaz-publication-magazine-club',
    tagline: 'Voice of Campus Creativity & Annual Magazine Aagaz',
    category: 'Cultural',
    description:
      'The editorial and publication club behind ABESEC’s annual campus magazine Aagaz, curating student articles, artwork, stories, and editorial design.',
    interest_tags: 'literature,writing,design',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/life-at-abes.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'TBD (Update via Admin)',
    achievements: [
      'Publishes ABESEC’s annual campus magazine Aagaz'
    ]
  },

  // ---------- C. SPORTS CLUB (1) ----------
  {
    name: 'ABESEC Sports Club',
    slug: 'abesec-sports-club',
    tagline: 'Cricket, Football, Basketball, Volleyball, Badminton, Tennis, Swimming & Athletics',
    category: 'Sports',
    description:
      'Central athletics and sports body of ABES Engineering College organizing inter-branch tournaments, the ABES Premier League (APL), and flagship sports fest Utsaah (@utsaaha_abesec24).',
    interest_tags: 'sports,fitness,athletics',
    faculty_coordinator: 'Mr. Manbendra Saha (Faculty Counselor)',
    student_head: 'Gaurav Chaudhry (General Secretary)',
    core_team: [{ name: 'Shivanshu Yadav', role: 'Joint Secretary' }],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/sports.html',
    instagram_url: 'https://www.instagram.com/sports_abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Inter-branch trials held before Utsaah & APL seasons (Update via Admin)',
    achievements: [
      'Flagship fests: Utsaah Inter-Branch Sports Fest & ABES Premier League (APL)'
    ]
  },

  // ---------- D. SOCIAL SERVICE, WELLNESS & ENVIRONMENT (6) ----------
  {
    name: 'NSS — National Service Scheme (ABESEC)',
    slug: 'nss-abesec',
    tagline: 'Not Me But You — Campus Community Impact & Social Drives',
    category: 'Social Service',
    description:
      'ABESEC unit of the National Service Scheme dedicated to community outreach, blood donation camps, Swachhta drives, awareness rallies, and civic responsibility.',
    interest_tags: 'social-service,volunteering,leadership',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'Tapasya Choudhary (Assistant Secretary)',
    core_team: [
      { name: 'Tapasya Choudhary', role: 'Assistant Secretary' },
      { name: 'Khyati Gupta', role: 'Event Head' },
      { name: 'Anmol Gupta', role: 'Event Head' },
      { name: 'Kshitij Rai', role: 'Event Head' },
      { name: 'Km Akansha', role: 'Social Media Head' },
      { name: 'Manas Kandwal', role: 'Social Media Head' }
    ],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/nss.html',
    instagram_url: 'https://www.instagram.com/nss_abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Annual volunteer enrollment drive (Update via Admin)',
    achievements: [
      'Hosts Annual Blood Donation & Swachhta Drive at ABESEC Dispensary Lawn'
    ]
  },
  {
    name: 'SYC — Spirituality and Yoga Club',
    slug: 'syc-spirituality-yoga-club',
    tagline: 'Where Holistic Wellness Meets Inner Harmony',
    category: 'Social Service',
    description:
      'Promotes physical health, mental clarity, mindfulness, and holistic student wellness through guided yoga sessions, workshops, and International Yoga Day celebrations.',
    interest_tags: 'yoga,wellness,social-service',
    faculty_coordinator: 'Prof. (Dr.) Rohit Rastogi, Prof. RR Panda, Ms. Rhea S. Srivastava',
    student_head: 'Core Team (Update President via Admin)',
    core_team: [
      { name: 'Ansh Shukla', role: 'Core Team' },
      { name: 'Suyash Kumar Jaiswal', role: 'Core Team' },
      { name: 'Divyanshu Pandey', role: 'Core Team' },
      { name: 'Riddhi Saraf', role: 'Core Team' },
      { name: 'Shivani Kumari', role: 'Core Team' },
      { name: 'Tushar Jindal', role: 'Core Team' }
    ],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/syc.html',
    instagram_url: 'https://www.instagram.com/syc_abesec/',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Open to all wellness enthusiasts (Update via Admin)',
    achievements: [
      'Leads annual International Yoga Day Celebration at ABESEC'
    ]
  },
  {
    name: 'Environ Club',
    slug: 'environ-club',
    tagline: 'Promoting Environmental Awareness & Campus Sustainability',
    category: 'Social Service',
    description:
      'Student environmental society advancing green initiatives, plantation drives, recycling campaigns, and eco-sustainability awareness across ABESEC.',
    interest_tags: 'social-service,environment',
    faculty_coordinator: 'Ms. Vineeta Pal, Mr. Abhishek Gupta',
    student_head: 'Ritika Yadav (General Secretary)',
    core_team: [{ name: 'Akshay Dhar Dubey', role: 'Joint Secretary' }],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/environ.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'TBD (Update via Admin)',
    achievements: []
  },
  {
    name: 'HUHC — Help Us to Help the Child',
    slug: 'huhc-help-us-to-help-the-child',
    tagline: 'Empowering Underserved Children Through Kiran Shiksha Sansthan',
    category: 'Social Service',
    description:
      'A student-led social initiative founded in 2012 by alumnus Shwet Prakash Srivastava to mentor and educate underserved children through Kiran Shiksha Sansthan.',
    interest_tags: 'social-service,education,volunteering',
    faculty_coordinator: 'Dr. Devendra Kumar Arya (Faculty Guide)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/life-at-abes.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Volunteer teaching & outreach sign-ups (Update via Admin)',
    achievements: [
      'Founded in 2012 by alumnus Shwet Prakash Srivastava; supports Kiran Shiksha Sansthan'
    ]
  },
  {
    name: 'LDL — Light De Literacy',
    slug: 'ldl-light-de-literacy',
    tagline: 'Educate, Empower, Enlighten (40+ Children Enrolled in Formal Schools)',
    category: 'Social Service',
    description:
      'Student volunteer chapter working tirelessly on foundational literacy and schooling access for underprivileged children, helping 40+ children enroll in formal schools.',
    interest_tags: 'social-service,education,volunteering',
    faculty_coordinator: 'TBD (Update via Admin)',
    student_head: 'TBD (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/life-at-abes.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Volunteer enrollment (Update via Admin)',
    achievements: [
      '40+ children enrolled in formal schools through LDL initiatives'
    ]
  },
  {
    name: 'NCC Unit (37th UP Battalion) & Unnat Bharat Abhiyaan (UBA)',
    slug: 'ncc-uba-abesec',
    tagline: 'Unity, Discipline & Rural Transformation Across 5 Adopted Villages',
    category: 'Social Service',
    description:
      'The National Cadet Corps (37th UP Battalion) unit and Unnat Bharat Abhiyaan cell of ABESEC fostering discipline, national service, fitness, and grassroots development across 5 adopted villages.',
    interest_tags: 'social-service,leadership,fitness',
    faculty_coordinator: 'Dr. Neha Singh Raghuvanshi (Associate NCC Officer)',
    student_head: 'Senior Under Officer / Cadet Lead (Update via Admin)',
    core_team: [],
    contact_email: '',
    website_url: 'https://www.abes.ac.in/life-at-abes.html',
    instagram_url: '',
    linkedin_url: '',
    other_platforms: [],
    recruitment_info: 'Annual NCC cadet selection & UBA volunteer registration (Update via Admin)',
    achievements: [
      'Active Unnat Bharat Abhiyaan outreach across 5 adopted villages'
    ]
  }
];

// ==================== 2. UPCOMING EVENTS (9) — 2027 Dates ====================
const upcomingEventsData = [
  {
    club_slug: 'nss-abesec',
    title: 'Annual Blood Donation & Swachhta Drive',
    description:
      'Join NSS ABESEC on Republic Day for our flagship campus blood donation camp and cleanliness awareness drive. Volunteers and donors receive participation certificates.',
    event_date: '2027-01-26T09:00:00+05:30',
    venue: 'ABESEC Dispensary Lawn',
    category: 'Social Service',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'abesec-sports-club',
    title: 'Utsaah 2027 — Inter-Branch Sports Fest',
    description:
      'The biggest inter-branch sporting showdown at ABESEC featuring cricket, football, basketball, volleyball, badminton, tennis, and athletics.',
    event_date: '2027-02-12T08:00:00+05:30',
    venue: 'ABESEC Sports Complex & Main Ground',
    category: 'Sports',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'abes-acm-student-chapter',
    title: 'ACPC 2K27 (ABES Collegiate Programming Contest)',
    description:
      'Flagship ICPC-style competitive programming contest organized by ABES ACM Student Chapter. Sharpen algorithms, data structures, and speed coding under pressure.',
    event_date: '2027-02-20T09:30:00+05:30',
    venue: 'Aryabhatta Block',
    category: 'Technical',
    prize_pool: '₹15,000+',
    registration_link: ''
  },
  {
    club_slug: 'dataverse-ds-ai-club',
    title: 'Hackoverse 2027',
    description:
      'DataVerse’s flagship AI, Machine Learning, and Data Science hackathon challenging student teams to ship real-world intelligent prototypes.',
    event_date: '2027-03-06T09:00:00+05:30',
    venue: 'Raman Block Auditorium',
    category: 'Technical',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'e-cell-abesec',
    title: 'E-Summit & Pitch Arena 2027',
    description:
      'ABESEC’s premier entrepreneurship summit featuring founder talks, startup stalls, networking sessions, and live investor-style pitching.',
    event_date: '2027-03-20T10:00:00+05:30',
    venue: 'Bhabha Block Seminar Hall',
    category: 'Technical',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'drones-and-robotics-club',
    title: 'Robo Hack 2.0 (Hardware Hackathon)',
    description:
      'Build, wire, program, and test autonomous bots and drone prototypes during an intensive hands-on hardware hackathon.',
    event_date: '2027-03-28T09:30:00+05:30',
    venue: 'Robotics Lab',
    category: 'Technical',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'arcade-ar-vr-gaming-club',
    title: 'Build-a-World AR/VR Hackathon',
    description:
      'Design and build immersive 3D, augmented reality, virtual reality, or interactive game experiences in teams at the Innovation Lab.',
    event_date: '2027-04-04T10:00:00+05:30',
    venue: 'Innovation Lab',
    category: 'Technical',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'kalakrit-cultural-club',
    title: 'Genero 2027 — Annual Cultural & Tech Fest',
    description:
      'ABESEC’s grand annual celebration bringing together dance, music, fashion, drama, coding, and campus energy on the Main Stage.',
    event_date: '2027-04-16T10:00:00+05:30',
    venue: 'ABESEC Main Stage',
    category: 'Cultural',
    prize_pool: '',
    registration_link: ''
  },
  {
    club_slug: 'abesec-mun-society',
    title: 'ABESEC MUN Conference 2027',
    description:
      'Two days of diplomacy, policy debate, resolution drafting, and committee simulations hosted by the Model United Nations Society.',
    event_date: '2027-04-24T09:00:00+05:30',
    venue: 'Seminar Hall 1 & 2',
    category: 'Cultural',
    prize_pool: '',
    registration_link: ''
  }
];

// ==================== 3. PREVIOUS EVENTS (12) — Winners Editable via Admin ====================
function defaultWinnersPlaceholder() {
  return [
    {
      position: '1st Place',
      name: 'Winner Team (Editable via Admin Panel)',
      branch_or_team: 'Update actual team names & branches in Admin Dashboard'
    },
    {
      position: '2nd Place',
      name: 'Runner-Up Team (Editable via Admin Panel)',
      branch_or_team: 'Update actual team names & branches in Admin Dashboard'
    },
    {
      position: '3rd Place',
      name: 'Second Runner-Up (Editable via Admin Panel)',
      branch_or_team: 'Update actual team names & branches in Admin Dashboard'
    }
  ];
}

const previousEventsData = [
  {
    club_slug: 'abes-acm-student-chapter',
    title: 'SAH 2K26 — Smart ABES Hackathon (Theme: ALGORYTHM)',
    description:
      'Flagship campus hackathon organized by ABES ACM Student Chapter under the theme ALGORYTHM, bringing together student innovators across domains.',
    event_date: '2026-01-27T09:00:00+05:30',
    venue: 'ABESEC Campus',
    category: 'Technical',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'gdg-on-campus-abesec',
    title: 'Tech Winter Break 2.0',
    description:
      'Winter developer learning series hosted by GDG on Campus ABESEC covering modern web, cloud, and AI project building.',
    event_date: '2026-12-19T10:00:00+05:30',
    venue: 'ABESEC Campus',
    category: 'Technical',
    winners: [
      {
        position: '1st Place',
        name: 'Top Builder / Highlight (Editable via Admin Panel)',
        branch_or_team: 'Update actual spotlight names in Admin Dashboard'
      }
    ]
  },
  {
    club_slug: 'gdg-on-campus-abesec',
    title: 'Mind The Gap 2.0 (UI/UX & Web3 Workshop)',
    description:
      'Interactive UI/UX design and Web3 fundamentals workshop conducted by GDG on Campus ABESEC for campus builders and designers.',
    event_date: '2025-11-29T10:00:00+05:30',
    venue: 'Seminar Hall, ABESEC',
    category: 'Technical',
    winners: [
      {
        position: 'Best Showcase',
        name: 'Participant Spotlight (Editable via Admin Panel)',
        branch_or_team: 'Update actual winners in Admin Dashboard'
      }
    ]
  },
  {
    club_slug: 'codechef-abesec-chapter',
    title: 'COC 3.0 (Harry Potter House Coding Cup)',
    description:
      'Themed competitive programming cup by CodeChef ABESEC Chapter where houses battled across algorithmic coding challenges.',
    event_date: '2026-02-14T10:00:00+05:30',
    venue: 'Aryabhatta Block Labs',
    category: 'Technical',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'software-development-club-sdc',
    title: 'HCLxABESEC Hackathon',
    description:
      'Industry-collaborated software hackathon hosted by the Software Development Club (SDC) solving practical engineering problem statements.',
    event_date: '2026-03-14T09:00:00+05:30',
    venue: 'ABESEC Auditorium',
    category: 'Technical',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'bitguild-coding-club',
    title: 'Coding Championship & DSA Bootcamp',
    description:
      'Guided Data Structures & Algorithms bootcamp culminating in a timed campus coding championship hosted by BitGuild.',
    event_date: '2026-04-10T10:00:00+05:30',
    venue: 'Raman Block Lab',
    category: 'Technical',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'e-cell-abesec',
    title: 'Illuminate Startup Workshop & NEC IITB Showcase',
    description:
      'Startup ideation workshop and National Entrepreneurship Challenge (NEC) IIT Bombay showcase organized by E-Cell ABESEC.',
    event_date: '2026-01-18T11:00:00+05:30',
    venue: 'Bhabha Block Seminar Hall',
    category: 'Technical',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'samvaad-theatre-drama-group',
    title: 'Nukkad Natak & Playhouse',
    description:
      'Powerful street theatre performances and stage plays presented by Samvaad Theatre & Drama Group.',
    event_date: '2026-03-22T15:00:00+05:30',
    venue: 'ABESEC Open Amphitheatre',
    category: 'Cultural',
    winners: [
      {
        position: 'Best Performance',
        name: 'Lead Cast / Team (Editable via Admin Panel)',
        branch_or_team: 'Update actual performers in Admin Dashboard'
      }
    ]
  },
  {
    club_slug: 'picturesque-photography-club',
    title: 'Picaavli & PixelScape',
    description:
      'Annual photography exhibition and cinematography showcase by Picturesque highlighting the best campus frames and short reels.',
    event_date: '2026-04-03T10:00:00+05:30',
    venue: 'ABESEC Campus Gallery',
    category: 'Cultural',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'minerva-literary-society',
    title: 'Fortify Debate & Poetry Slam',
    description:
      'High-energy parliamentary debates and expressive slam poetry evening organized by Minerva Literary Society.',
    event_date: '2026-02-28T11:00:00+05:30',
    venue: 'Seminar Hall 1',
    category: 'Cultural',
    winners: defaultWinnersPlaceholder()
  },
  {
    club_slug: 'abesec-sports-club',
    title: 'ABES Premier League (APL)',
    description:
      'Campus-wide cricket league bringing fierce inter-branch competition and packed crowds to the ABESEC Main Ground.',
    event_date: '2026-03-08T08:00:00+05:30',
    venue: 'ABESEC Main Ground',
    category: 'Sports',
    winners: [
      {
        position: 'Champions',
        name: 'Winning Team (Editable via Admin Panel)',
        branch_or_team: 'Update actual branch team in Admin Dashboard'
      },
      {
        position: 'Runners-Up',
        name: 'Runner-Up Team (Editable via Admin Panel)',
        branch_or_team: 'Update actual branch team in Admin Dashboard'
      }
    ]
  },
  {
    club_slug: 'syc-spirituality-yoga-club',
    title: 'International Yoga Day Celebration',
    description:
      'Morning campus yoga, pranayama, and mindfulness session led by the Spirituality and Yoga Club (SYC).',
    event_date: '2026-06-21T06:30:00+05:30',
    venue: 'ABESEC Main Lawn',
    category: 'Social Service',
    winners: [
      {
        position: 'Special Highlight',
        name: 'Yoga Day Coordinators (Editable via Admin Panel)',
        branch_or_team: 'Update event highlights in Admin Dashboard'
      }
    ]
  }
];

async function runSeed() {
  console.log(
    `Seeding Campus Connect (ABESEC) database [${db.isPostgres ? 'Supabase PostgreSQL' : 'Local SQLite'}]...`
  );

  // ---------- 1. Seed Default Admin & Demo Student ----------
  const adminEmail = 'admin@abes.ac.in';
  const studentEmail = 'student@abes.ac.in';

  const insertUserSql = `
    INSERT INTO users (name, email, password_hash, branch, year, role, interests)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (email) DO NOTHING
  `;

  const adminHash = await bcrypt.hash('Admin@123', SALT_ROUNDS);
  await db.run(insertUserSql, [
    'ABESEC Campus Admin',
    adminEmail,
    adminHash,
    'Administration',
    'Faculty',
    'admin',
    ''
  ]);

  const studentHash = await bcrypt.hash('Student@123', SALT_ROUNDS);
  await db.run(insertUserSql, [
    'Aarav Sharma',
    studentEmail,
    studentHash,
    'CSE',
    '2nd Year',
    'student',
    'coding,ai-ml,photography,entrepreneurship'
  ]);

  const studentUser = await db.get('SELECT * FROM users WHERE email = ?', [studentEmail]);

  // ---------- 2. Seed All 27 ABESEC Clubs ----------
  const insertClubSql = `
    INSERT INTO clubs (
      name, slug, tagline, category, description, interest_tags,
      faculty_coordinator, student_head, core_team_json, contact_email,
      website_url, instagram_url, linkedin_url, other_platforms_json,
      recruitment_info, achievements_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (slug) DO NOTHING
  `;

  const slugToClubId = {};

  for (const club of clubsData) {
    await db.run(insertClubSql, [
      club.name,
      club.slug,
      club.tagline,
      club.category,
      club.description,
      club.interest_tags,
      club.faculty_coordinator,
      club.student_head,
      JSON.stringify(club.core_team || []),
      club.contact_email || '',
      club.website_url || '',
      club.instagram_url || '',
      club.linkedin_url || '',
      JSON.stringify(club.other_platforms || []),
      club.recruitment_info || '',
      JSON.stringify(club.achievements || [])
    ]);

    const row = await db.get('SELECT id FROM clubs WHERE slug = ?', [club.slug]);
    if (row) {
      slugToClubId[club.slug] = row.id;
    }
  }

  // ---------- 3. Seed Upcoming & Previous Events ----------
  const checkEventSql = 'SELECT id FROM events WHERE club_id = ? AND title = ?';
  const insertEventSql = `
    INSERT INTO events (
      club_id, title, description, event_date, venue, category, status,
      prize_pool, registration_link, winners_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  let upcomingCount = 0;
  for (const ev of upcomingEventsData) {
    const clubId = slugToClubId[ev.club_slug];
    if (!clubId) continue;
    if (!(await db.get(checkEventSql, [clubId, ev.title]))) {
      await db.run(insertEventSql, [
        clubId,
        ev.title,
        ev.description,
        ev.event_date,
        ev.venue,
        ev.category,
        'upcoming',
        ev.prize_pool || '',
        ev.registration_link || '',
        '[]'
      ]);
      upcomingCount++;
    }
  }

  let previousCount = 0;
  for (const ev of previousEventsData) {
    const clubId = slugToClubId[ev.club_slug];
    if (!clubId) continue;
    if (!(await db.get(checkEventSql, [clubId, ev.title]))) {
      await db.run(insertEventSql, [
        clubId,
        ev.title,
        ev.description,
        ev.event_date,
        ev.venue,
        ev.category,
        'previous',
        '',
        '',
        JSON.stringify(ev.winners || [])
      ]);
      previousCount++;
    }
  }

  // ---------- 4. Seed Demo Student Memberships & 1 Sample QR Ticket ----------
  if (studentUser) {
    const insertMembershipSql = `
      INSERT INTO club_memberships (user_id, club_id) VALUES (?, ?)
      ON CONFLICT (user_id, club_id) DO NOTHING
    `;
    for (const slug of ['abes-acm-student-chapter', 'gdg-on-campus-abesec']) {
      if (slugToClubId[slug]) {
        await db.run(insertMembershipSql, [studentUser.id, slugToClubId[slug]]);
      }
    }

    const sampleEvent = await db.get(
      "SELECT * FROM events WHERE title = ? AND status = 'upcoming'",
      ['Annual Blood Donation & Swachhta Drive']
    );

    if (sampleEvent) {
      const existingReg = await db.get(
        'SELECT id FROM event_registrations WHERE user_id = ? AND event_id = ?',
        [studentUser.id, sampleEvent.id]
      );

      if (!existingReg) {
        const ticketCode = `CC-ABES-${sampleEvent.id}-${studentUser.id}-${crypto
          .randomBytes(3)
          .toString('hex')
          .toUpperCase()}`;

        const qrPayload = {
          ticketCode,
          studentName: studentUser.name,
          email: studentUser.email,
          branch: studentUser.branch,
          eventTitle: sampleEvent.title,
          eventDate: sampleEvent.event_date
        };

        const qrDataUrl = await QRCode.toDataURL(JSON.stringify(qrPayload), {
          width: 300,
          margin: 2,
          color: { dark: '#111827', light: '#FFFFFF' }
        });

        await db.run(
          `INSERT INTO event_registrations (user_id, event_id, ticket_code, qr_data_url)
           VALUES (?, ?, ?, ?)`,
          [studentUser.id, sampleEvent.id, ticketCode, qrDataUrl]
        );
      }
    }
  }

  const totalClubs = Number((await db.get('SELECT COUNT(*) AS count FROM clubs')).count);
  const totalEvents = Number((await db.get('SELECT COUNT(*) AS count FROM events')).count);
  const totalUsers = Number((await db.get('SELECT COUNT(*) AS count FROM users')).count);

  console.log('Seed completed!');
  console.log(`- Total Clubs in DB: ${totalClubs} (Expected: 27)`);
  console.log(`- Total Events in DB: ${totalEvents} (+${upcomingCount} upcoming, +${previousCount} previous added)`);
  console.log(`- Total Users in DB: ${totalUsers}`);
  console.log('Default Credentials:');
  console.log('  Admin   -> admin@abes.ac.in / Admin@123');
  console.log('  Student -> student@abes.ac.in / Student@123');

  await db.close();
}

runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
