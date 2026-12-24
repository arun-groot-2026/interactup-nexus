// Facts taken from interactup.in in December 2026. Do not add numbers, dates or quotes that are not here.

export const links = {
  community: 'https://chat.whatsapp.com/HrgxdxPQEn9DAlp4PFH6d0',
  linkedin: 'https://www.linkedin.com/company/interactup/',
  instagram: 'https://www.instagram.com/interactup/',
  officialSite: 'https://interactup.in/',
  certificateCheck: 'https://interactup.in/streak',
  memberLogin: 'https://interactup.in/',
};

/** InteractUp's own figures. Always attribute them: "InteractUp counts 6,000+ members". */
export const reach = { members: '6,000+', campuses: '45+' };

export type Obstacle = 'freeze' | 'experience' | 'idea' | 'people' | 'learn';

export const obstacles: { id: Obstacle; label: string }[] = [
  { id: 'freeze', label: 'I freeze when I have to speak' },
  { id: 'experience', label: 'I need real experience' },
  { id: 'idea', label: 'I have an idea and no team' },
  { id: 'people', label: 'I want to meet people' },
  { id: 'learn', label: 'I want to learn something hard' },
];

export type Programme = {
  id: string;
  name: string;
  what: string;
  detail?: string;
  helps: Obstacle[]; // strongest match first
  cost: string;
  action?: { label: string; href: string };
};

const form = (id: string) => `https://forms.gle/${id}`;
const wa = (text: string) => `https://wa.me/918383848516?text=${encodeURIComponent(text)}`;

export const programmes: Programme[] = [
  { id: 'fluency', name: 'Fluency batches', what: 'Weekly speaking practice in a batch of four, so you talk every session.', detail: 'Impromptu topics, debates and feedback.', helps: ['freeze', 'learn'], cost: 'Free', action: { label: 'Apply for a batch', href: form('SZy3e6jAoV2F4b1NA') } },
  { id: 'community', name: 'Weekend showcases', what: 'Debate, JAM, extempore and Turncoat rounds with other students.', detail: 'Also mock interviews and speaking contests.', helps: ['freeze', 'people'], cost: 'Free', action: { label: 'Join on WhatsApp', href: links.community } },
  { id: 'theatre', name: 'Theatre group', what: 'Acting, storytelling and scriptwriting for people who want a stage.', helps: ['freeze', 'people'], cost: 'Free', action: { label: 'Join the group', href: form('PW6s6u4vn4RMKpxs8') } },
  { id: 'connect', name: 'Connect Circle', what: 'Ten to twelve people who meet every two weeks and talk honestly.', helps: ['people', 'freeze'], cost: 'Free', action: { label: 'Ask for a seat', href: form('EJ5njy2RpcLyCZdo7') } },
  { id: 'projects', name: 'Live projects', what: 'Field work for companies: audits, market research and campus drives.', detail: 'Past projects include mystery, stock and fixed asset audits.', helps: ['experience'], cost: 'Free to join', action: { label: 'Ask about the next one', href: wa('Hi InteractUp, I am a student and would like to hear about the next live project.') } },
  { id: 'professionals', name: 'Professionals network', what: 'Meetups where working people swap openings, referrals and advice.', helps: ['experience', 'people'], cost: 'Free', action: { label: 'Register for meetups', href: form('VrsZXdP883nYTSEh6') } },
  { id: 'nutrients', name: 'Mind Nutrients', what: 'Six or seven people each study a hard topic, then teach it in ten minutes.', detail: 'Invite only. Topics run from valuation to AI tools.', helps: ['learn', 'experience'], cost: 'Free', action: { label: 'Apply for an invite', href: form('HPDf9FKAobU9k91t7') } },
  { id: 'inspire', name: 'InspireTalk', what: 'Founders and senior leaders speak and take questions.', helps: ['learn', 'experience'], cost: 'Free', action: { label: 'Hear about the next talk', href: links.community } },
  { id: 'startup', name: 'Start-Up group', what: 'Founders looking for co-founders, funding events and a place to pitch.', helps: ['idea', 'people'], cost: 'Free', action: { label: 'Message the group', href: wa("Hi! I'm interested in joining the InteractUp Start-Up Group.") } },
  { id: 'blueprint', name: 'Blueprint Syndicate', what: 'Work out a business model with other builders and test it.', helps: ['idea', 'learn'], cost: 'Free', action: { label: 'Send your idea', href: wa('Hi InteractUp, I have a business idea and would like to join Blueprint Syndicate.') } },
  { id: 'international', name: 'InteractUp International', what: 'A monthly online meet with delegates from other countries.', helps: ['people', 'learn'], cost: 'Free', action: { label: 'Ask for the next date', href: wa('Hi InteractUp, when is the next InteractUp International meet?') } },
  { id: 'social', name: 'InteractUp Social', what: 'Volunteering with schools and local communities.', helps: ['people', 'experience'], cost: 'Free', action: { label: 'Volunteer', href: links.community } },
  { id: 'linkedin', name: 'LinkedIn branding', what: 'Structured help with your profile, posts and CV.', helps: ['experience', 'learn'], cost: 'Paid, ₹2,500', action: { label: 'See the programme', href: form('u7ybJGzvtaaZyimN9') } },
];

export const cities = ['Delhi NCR', 'Mumbai', 'Bengaluru', 'Pune', 'Kolkata'];

export const projectTracks = [
  { name: 'Mystery audit', what: 'Store, branch and customer experience visits', status: 'Done before' },
  { name: 'Fixed asset audit', what: 'Checking, tagging and locating physical assets', status: 'Done before' },
  { name: 'Stock audit', what: 'Counting warehouse and retail inventory', status: 'Done before' },
  { name: 'Market and youth research', what: 'Field surveys and retail checks', status: 'Open' },
  { name: 'Campus activation', what: 'Outreach, launches and awareness drives', status: 'Open' },
  { name: 'Managed competitions', what: 'Case leagues and branded contests, run for you', status: 'Open' },
];

export const immersion = {
  place: 'New Delhi',
  minDays: 2,
  maxDays: 7,
  minStudents: 20,
  ratePerStudentPerDay: 3000, // starting rate, INR
  covers: ['Stay', 'Meals', 'Workshops', 'Sightseeing', 'On-ground coordination'],
  highlight: 'The Real Delhi Market Challenge: teams get a small sum and try to multiply it in a live market.',
  page: 'https://interactup.in/immersion.html',
};

export const chapterBenefits = [
  'Competitions on your campus',
  'Live industry projects for students',
  'Internships that fit the campus calendar',
  'Places for students at international meets',
];
