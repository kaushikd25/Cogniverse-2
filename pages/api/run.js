// pages/api/run.js
import OpenAI from "openai";
import clientPromise from "../../lib/mongodb";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ message: "Only POST requests allowed" });
  }

  const { prompt } = req.body;

  // 🧠 Helper: fallback agents
  const getFallbackAgents = (input) => {
    return [
      {
        agent: "System",
        content:
          "⚠️ OpenAI API quota/token limitation (demo mode).\n" +
          'Showing simulated AI responses for demonstration.\n' +
          '👉 For best demo, try: "Build a food app".'
      },
      {
        agent: "DevAgent",
        content:
          `To build "${input}", we can design a scalable full-stack system using Next.js for frontend, Node.js APIs for backend, and MongoDB for data storage. The architecture should be modular and optimized for performance.`
      },
      {
        agent: "UXAgent",
        content:
          `From a UX perspective, "${input}" should focus on simplicity, intuitive navigation, and responsive design. Reducing friction and improving usability will be key.`
      },
      {
        agent: "AnalystAgent",
        content:
          `Strategically, "${input}" has strong potential if it solves a real user problem. Focus on engagement metrics, retention, and iterative improvements.`
      }
    ];
  };

  try {
    // 🧠 Try real OpenAI call
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are simulating a collaborative team of three experts: Developer, UX Designer, and Business Analyst. Provide structured insights."
        },
        {
          role: "user",
          content: prompt
        }
      ],
    });

    const aiResponse = completion.choices?.[0]?.message?.content;

    // 🎯 Structure into agents (even real response looks multi-agent)
    const agents = [
      {
        agent: "DevAgent",
        content: aiResponse || "No response generated."
      },
      {
        agent: "UXAgent",
        content:
          "Enhance the solution with intuitive UI, smooth navigation, and responsive design patterns."
      },
      {
        agent: "AnalystAgent",
        content:
          "Track KPIs like user engagement, retention, and scalability for long-term success."
      }
    ];

    // 🗄️ Save to MongoDB
    try {
      const client = await clientPromise;
      const db = client.db("CogniverseDB");
      const collection = db.collection("prompts");

      await collection.insertOne({
        prompt,
        agents,
        source: "openai",
        createdAt: new Date()
      });
    } catch (dbErr) {
      console.error("Mongo persist error:", dbErr);
    }

    return res.status(200).json({ agents });

  } catch (error) {
    console.error("OpenAI error:", error.message);

    // 🔁 FALLBACK MODE
    const agents = getFallbackAgents(prompt);

    // 🗄️ Save fallback too (good for demo logs)
    try {
      const client = await clientPromise;
      const db = client.db("CogniverseDB");
      const collection = db.collection("prompts");

      await collection.insertOne({
        prompt,
        agents,
        source: "fallback",
        error: error.message,
        createdAt: new Date()
      });
    } catch (dbErr) {
      console.error("Mongo persist error:", dbErr);
    }

    return res.status(200).json({ agents });
  }
}