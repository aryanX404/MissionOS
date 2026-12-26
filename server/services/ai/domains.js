// Built-in curricula for common goals, used by the offline planner.
//
// When a goal matches a domain (by its title first, then its description),
// the roadmap phases and daily tasks come from here, so "Become a Robotics
// Engineer" gets "Write a ROS 2 publisher node that sends /cmd_vel" even with
// an empty description. Each topic has a concrete `build` task; topics
// without one get a generic "small working example" task.
//
// kind: "tech" (study / build / notes) or "language" (words / speak / write).

const t = (name, build) => ({ name, build });

const TECH_TASKS = [
  { title: (topic) => `Study ${topic.name}: one tutorial or docs chapter, with notes`, share: 0.35 },
  { title: (topic) => topic.build || `Build a small working example of ${topic.name}`, share: 0.5 },
  { title: (topic) => `Write 3 things you learned about ${topic.name}`, share: 0.15 },
];

const LANGUAGE_TASKS = [
  { title: (topic, d) => topic.build || `Learn 15 ${d.language} words for ${topic.name.toLowerCase()}`, share: 0.4 },
  {
    title: (topic, d) => `Shadow a native ${d.language} speaker on ${topic.name.toLowerCase()} for 10 minutes, out loud`,
    share: 0.35,
  },
  { title: (topic, d) => `Write 5 ${d.language} sentences using today's ${topic.name.toLowerCase()}`, share: 0.25 },
];

export const DOMAIN_TASKS = { tech: TECH_TASKS, language: LANGUAGE_TASKS };

const DOMAINS = [
  {
    id: "robotics",
    kind: "tech",
    match: /robot|\bros\b|\bros ?2\b|ros@|mechatronic|drone|autonomous vehicle/i,
    phases: [
      {
        title: "Foundations",
        description: "Linux, Python and the ROS 2 basics every robotics role expects.",
        topics: [
          t("Linux & terminal basics", "Install ROS 2 Humble on Ubuntu and run the turtlesim demo"),
          t("Python for robotics", "Write a Python script that reads IMU data from a CSV and plots it"),
          t("ROS 2 nodes and topics", "Write a ROS 2 publisher node that sends /cmd_vel to turtlesim"),
          t("ROS 2 services and parameters", "Add a ROS 2 service that resets the turtle's position"),
        ],
      },
      {
        title: "Simulation",
        description: "Model a robot and drive it in simulation.",
        topics: [
          t("URDF robot models", "Write a URDF for a 2-wheel robot and view it in RViz"),
          t("Gazebo simulation", "Spawn your URDF robot in Gazebo and drive it with teleop"),
          t("TF2 transforms", "Broadcast a TF2 frame for a sensor mounted on your robot"),
        ],
      },
      {
        title: "Autonomy",
        description: "Sensors, mapping and navigation: what makes a robot autonomous.",
        topics: [
          t("LiDAR and IMU sensors", "Add a simulated LiDAR to your robot and echo /scan"),
          t("SLAM", "Map a Gazebo world with slam_toolbox and save the map"),
          t("Nav2 navigation", "Send a Nav2 goal pose to your robot in the saved map"),
          t("Robot kinematics", "Code the forward kinematics of a 2-link arm in Python"),
          t("PID control", "Tune a PID controller that keeps a simulated robot on a line"),
        ],
      },
      {
        title: "Portfolio & applications",
        description: "Show your work and apply.",
        topics: [
          t("Portfolio demo", "Record a 1-minute video of your robot navigating autonomously"),
          t("GitHub README", "Write a README with a GIF for your best robotics repo"),
          t("Applications", "Apply to 3 robotics roles and list the skills each one asks for"),
          t("Interview practice", "Explain SLAM and PID control out loud in 2 minutes each"),
        ],
      },
    ],
  },
  {
    id: "software",
    kind: "tech",
    match: /software engineer|\bsde\b|placement|google|amazon|microsoft|faang|\bdsa\b|leetcode|coding interview|data structure/i,
    phases: [
      {
        title: "DSA foundations",
        description: "The patterns behind most interview questions.",
        topics: [
          t("Arrays and strings", "Solve 3 LeetCode problems on arrays and strings (1 easy, 2 medium)"),
          t("Hashing", "Solve 3 LeetCode problems that use a hash map"),
          t("Two pointers and sliding window", "Solve 3 sliding-window problems on LeetCode"),
          t("Recursion and backtracking", "Solve 2 backtracking problems (subsets, permutations)"),
        ],
      },
      {
        title: "Core DSA",
        description: "Trees, graphs and dynamic programming.",
        topics: [
          t("Binary trees", "Solve 3 binary-tree problems, including one level-order traversal"),
          t("Graphs: BFS and DFS", "Solve 2 graph problems with BFS and 1 with DFS"),
          t("Dynamic programming", "Solve 2 DP problems and write the recurrence for each"),
          t("Heaps and priority queues", "Solve 2 top-K problems with a heap"),
        ],
      },
      {
        title: "Projects & CS basics",
        description: "One solid project plus the CS theory interviews ask about.",
        topics: [
          t("A full-stack project", "Ship one feature of your portfolio project end to end"),
          t("DBMS and OS basics", "Answer 10 DBMS / OS interview questions in your own words"),
          t("System design basics", "Sketch the design of a URL shortener: API, database, scaling"),
        ],
      },
      {
        title: "Interviews",
        description: "Practice until it feels normal, and apply every week.",
        topics: [
          t("Mock interviews", "Do a 45-minute timed mock interview on 2 medium problems"),
          t("Behavioural stories", "Write 3 STAR stories from your projects"),
          t("Applications", "Apply to 5 roles with a resume tailored to each"),
        ],
      },
    ],
  },
  {
    id: "ml",
    kind: "tech",
    match: /\bai\b|\bml\b|ai\/ml|machine learning|deep learning|data scien|neural/i,
    phases: [
      {
        title: "Python & data",
        description: "The tools every ML project starts with.",
        topics: [
          t("NumPy", "Implement mean, std and matrix multiply with NumPy on a small dataset"),
          t("Pandas", "Clean and summarise a Kaggle CSV with Pandas"),
          t("Statistics basics", "Compute and plot a distribution, mean and variance for one dataset"),
        ],
      },
      {
        title: "Classic ML",
        description: "Supervised learning with scikit-learn.",
        topics: [
          t("Linear regression", "Train a linear regression in scikit-learn and report the RMSE"),
          t("Classification", "Train a logistic regression classifier and print a confusion matrix"),
          t("Model evaluation", "Compare 2 models with cross-validation on the same dataset"),
        ],
      },
      {
        title: "Deep learning",
        description: "Neural networks with PyTorch.",
        topics: [
          t("Neural networks in PyTorch", "Train a small PyTorch MLP on MNIST"),
          t("CNNs", "Train a CNN on CIFAR-10 and plot the loss curve"),
          t("Transfer learning", "Fine-tune a pretrained ResNet on a small image set"),
        ],
      },
      {
        title: "Portfolio",
        description: "One end-to-end project you can show.",
        topics: [
          t("Kaggle project", "Submit a model to a Kaggle competition and note the score"),
          t("Project write-up", "Write a README explaining your model, data and results"),
        ],
      },
    ],
  },
  {
    id: "sql",
    kind: "tech",
    match: /\bsql\b|psql|postgres|mysql|database|business analyst/i,
    phases: [
      {
        title: "Query basics",
        description: "Read data with confidence.",
        topics: [
          t("SELECT and WHERE", "Write 10 SELECT queries with WHERE filters on a sample database"),
          t("ORDER BY and LIMIT", "Find the top 5 customers by spend with ORDER BY and LIMIT"),
          t("Aggregates and GROUP BY", "Write 5 GROUP BY queries with COUNT, SUM and AVG"),
        ],
      },
      {
        title: "Joins & subqueries",
        description: "Combine tables like a real analyst.",
        topics: [
          t("JOINs", "Write INNER, LEFT and self joins across 3 tables"),
          t("Subqueries and CTEs", "Rewrite 2 subqueries as CTEs"),
          t("Window functions", "Rank products by sales per category with a window function"),
        ],
      },
      {
        title: "Analysis",
        description: "Answer business questions with SQL.",
        topics: [
          t("Business case study", "Answer 5 business questions on an e-commerce dataset with SQL"),
          t("Indexes and EXPLAIN", "Add an index and compare EXPLAIN output before and after"),
        ],
      },
      {
        title: "Interview prep",
        description: "Timed practice on interview-style questions.",
        topics: [
          t("SQL interview questions", "Solve 3 SQL problems on LeetCode or StrataScratch in 30 minutes"),
          t("Portfolio", "Publish one SQL analysis with its queries and findings on GitHub"),
        ],
      },
    ],
  },
  {
    id: "web",
    kind: "tech",
    match: /web ?dev|frontend|front-end|react|full ?stack|javascript|mern/i,
    phases: [
      {
        title: "Web basics",
        description: "HTML, CSS and JavaScript.",
        topics: [
          t("HTML and CSS layout", "Build a responsive landing section with Flexbox and Grid"),
          t("JavaScript basics", "Write a to-do list in plain JavaScript"),
          t("The DOM", "Add filtering and keyboard shortcuts to your to-do list"),
        ],
      },
      {
        title: "React",
        description: "Components, state and data.",
        topics: [
          t("React components", "Rebuild your to-do list as React components"),
          t("React state and effects", "Fetch data from a public API and show it in React"),
        ],
      },
      {
        title: "Back end",
        description: "APIs and a database.",
        topics: [
          t("Node and Express", "Write a REST API with Express for your to-do list"),
          t("MongoDB", "Store your to-dos in MongoDB with Mongoose"),
        ],
      },
      {
        title: "Ship it",
        description: "Deploy and show it.",
        topics: [
          t("Deployment", "Deploy your full-stack app and share the link"),
          t("Portfolio", "Write a README with screenshots for the app"),
        ],
      },
    ],
  },
];

// Languages: phases and topics are shared, with script topics where needed.
const LANGUAGES = {
  japanese: { name: "Japanese", match: /japan|nihongo|jlpt/i, script: ["Hiragana", "Katakana", "First 20 kanji"] },
  telugu: { name: "Telugu", match: /telugu/i, script: ["Telugu vowels (అచ్చులు)", "Telugu consonants (హల్లులు)", "Vowel signs (గుణింతాలు)"] },
  hindi: { name: "Hindi", match: /hindi/i, script: ["Devanagari vowels", "Devanagari consonants"] },
  tamil: { name: "Tamil", match: /tamil/i, script: ["Tamil vowels", "Tamil consonants"] },
  kannada: { name: "Kannada", match: /kannada/i, script: ["Kannada vowels", "Kannada consonants"] },
  korean: { name: "Korean", match: /korean|hangul/i, script: ["Hangul vowels", "Hangul consonants"] },
  chinese: { name: "Mandarin", match: /chinese|mandarin/i, script: ["Pinyin and tones", "First 50 characters"] },
  arabic: { name: "Arabic", match: /arabic/i, script: ["Arabic letters", "Short vowels"] },
  spanish: { name: "Spanish", match: /spanish|espa[nñ]ol/i, script: [] },
  french: { name: "French", match: /french|fran[cç]ais/i, script: [] },
  german: { name: "German", match: /german|deutsch/i, script: [] },
};

const languageDomain = (lang) => ({
  id: `language-${lang.name.toLowerCase()}`,
  kind: "language",
  language: lang.name,
  phases: [
    {
      title: lang.script.length ? "Script & sounds" : "Sounds & basics",
      description: `Read and pronounce ${lang.name}.`,
      topics: [
        ...lang.script.map((s) => t(s, `Learn and write ${s} 3 times each, saying each sound out loud`)),
        t("Greetings and introductions"),
      ],
    },
    {
      title: "Survival phrases",
      description: "The phrases you need in the first conversation.",
      topics: [t("Numbers, days and time"), t("Food and ordering"), t("Asking questions"), t("Family and people")],
    },
    {
      title: "Everyday conversation",
      description: "Talk about your day and what you like.",
      topics: [t("Common verbs"), t("Past and future tense"), t("Describing things"), t("Feelings and opinions")],
    },
    {
      title: "Real conversations",
      description: "Speak with people and understand native speed.",
      topics: [
        t("Listening practice", `Watch 10 minutes of a ${lang.name} video with ${lang.name} subtitles and note 10 new words`),
        t("Speaking practice", `Have a 10-minute ${lang.name} conversation (tutor, friend or voice note)`),
        t("Short stories", `Read a short ${lang.name} story and summarise it in 3 sentences`),
      ],
    },
  ],
});

// The domain for a goal, or null. Title first, then description.
export const findDomain = (goal) => {
  const texts = [goal.title || "", goal.description || ""];
  for (const text of texts) {
    for (const lang of Object.values(LANGUAGES)) {
      if (lang.match.test(text)) return languageDomain(lang);
    }
    const domain = DOMAINS.find((d) => d.match.test(text));
    if (domain) return domain;
  }
  return null;
};

// The topic object for a topic name in a domain (or a plain one).
export const findTopic = (domain, name) => {
  for (const phase of domain.phases) {
    const topic = phase.topics.find((tp) => tp.name === name);
    if (topic) return topic;
  }
  return t(name);
};

// Every phase-title list the offline planner can produce (to spot old roadmaps).
export const domainPhaseTitles = () => [
  ...DOMAINS.map((d) => d.phases.map((p) => p.title).join("|")),
  ...Object.values(LANGUAGES).map((l) => languageDomain(l).phases.map((p) => p.title).join("|")),
];
