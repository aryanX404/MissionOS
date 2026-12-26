// Degrees and branches offered on the College card. Anything else can be typed.
// A branch is saved in its short form: that's what fits on the card.
const ENGINEERING = [
  { value: "CSE", label: "Computer Science (CSE)" },
  { value: "IT", label: "Information Technology (IT)" },
  { value: "AI & ML", label: "AI and Machine Learning" },
  { value: "Data Science", label: "Data Science" },
  { value: "ECE", label: "Electronics and Communication (ECE)" },
  { value: "EE", label: "Electrical (EE)" },
  { value: "EEE", label: "Electrical and Electronics (EEE)" },
  { value: "Mechanical", label: "Mechanical (ME)" },
  { value: "Smart Manufacturing", label: "Smart Manufacturing (SM)" },
  { value: "Mechatronics", label: "Mechatronics" },
  { value: "Robotics", label: "Robotics and Automation" },
  { value: "Civil", label: "Civil (CE)" },
  { value: "Chemical", label: "Chemical" },
  { value: "Aerospace", label: "Aerospace" },
  { value: "Biotech", label: "Biotechnology" },
  { value: "Metallurgy", label: "Metallurgy and Materials" },
];

const same = (names) => names.map((name) => ({ value: name, label: name }));
const DESIGN = same(["Product Design", "Interaction Design", "Visual Communication", "Fashion Design", "Interior Design", "Animation"]);
const SCIENCE = same(["Physics", "Chemistry", "Mathematics", "Biology", "Computer Science", "Statistics"]);
const COMPUTING = same(["General", "Data Science", "AI & ML", "Cyber Security"]);
const BUSINESS = same(["General", "Finance", "Marketing", "Human Resources", "Operations", "Business Analytics"]);
const COMMERCE = same(["General", "Accounting", "Finance", "Banking"]);
const ARTS = same(["Economics", "English", "History", "Political Science", "Psychology", "Sociology"]);

// Bachelor's degrees that take three or four years get the longer length, so
// that nobody in a fourth year is left without their semester.
export const DEGREES = [
  { value: "B.Tech", semesters: 8, branches: ENGINEERING },
  { value: "B.E.", semesters: 8, branches: ENGINEERING },
  { value: "B.Des", semesters: 8, branches: DESIGN },
  { value: "B.Arch", semesters: 10, branches: [] },
  { value: "B.Sc", semesters: 8, branches: SCIENCE },
  { value: "BCA", semesters: 8, branches: COMPUTING },
  { value: "BBA", semesters: 8, branches: BUSINESS },
  { value: "B.Com", semesters: 8, branches: COMMERCE },
  { value: "BA", semesters: 8, branches: ARTS },
  { value: "M.Tech", semesters: 4, branches: ENGINEERING },
  { value: "M.Des", semesters: 4, branches: DESIGN },
  { value: "M.Sc", semesters: 4, branches: SCIENCE },
  { value: "MCA", semesters: 4, branches: COMPUTING },
  { value: "MBA", semesters: 4, branches: BUSINESS },
  { value: "Dual Degree", semesters: 10, branches: ENGINEERING },
  { value: "PhD", semesters: 10, branches: [...ENGINEERING, ...SCIENCE.filter((s) => s.value !== "Computer Science")] },
  { value: "Diploma", semesters: 6, branches: ENGINEERING },
];

const MAX_SEMESTERS = 10; // same limit as the server
const USUAL_SEMESTERS = 8;

const find = (degree) => DEGREES.find((d) => d.value === degree);

export const branchesOf = (degree) => find(degree)?.branches || [];

// How many semesters can be picked. A typed degree can be any length.
export const semestersOf = (degree) => find(degree)?.semesters || (degree ? MAX_SEMESTERS : USUAL_SEMESTERS);

export const isListed = (degree) => Boolean(find(degree));

export const upTo = (count) => Array.from({ length: count }, (_, i) => i + 1);
