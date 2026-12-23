export const answers: Record<string, string> = {
  cando:
    "I build LLM systems that turn messy documents into usable tables, and I analyse operational data. The Bank of China pipeline is the clearest example.",
  hire:
    "I led three AI projects in one internship and cut financial-report processing time by 97%, from about three hours to five minutes per file.",
  start: "I am available from January 2027, on an IANG visa, with no sponsorship required.",
  project:
    "Bank of China document automation: multimodal table recognition, JSON schema editing, and CRUD backfill. Processing time fell 97%.",
}

export const skills = [
  {
    group: "Languages",
    items: [
      ["Python", "Built the Bank of China report-structuring pipeline and China Telecom network-monitoring scripts in Python."],
      ["Golang", "Listed programming language in my CV, alongside Python, MATLAB and R."],
      ["MATLAB", "Listed programming language in my CV, from a mathematics and statistical-modelling background."],
      ["R", "Listed programming language in my CV; R notebook in my toolset."],
    ],
  },
  {
    group: "AI / LLM",
    items: [
      ["Multimodal LLM APIs", "Visual table recognition on non-standard financial reports — 97% processing-time cut."],
      ["JSON schema & CRUD", "Custom JSON schema representing banking tables, enabling accurate LLM-driven spreadsheet editing."],
      ["Multi-agent platforms", "Developed an office skill on the bank’s multi-agent platform, deployed end to end to production."],
      ["Task orchestration", "Model invocation, task orchestration and service scaling in hands-on AI engineering work."],
    ],
  },
  {
    group: "Data",
    items: [
      ["Dashboards", "Operational-data and customer-segment dashboards at Industrial Bank, supporting business decisions."],
      ["Forecasting", "Hourly EV charging demand and peak forecasting; five-model comparison on a 200-station pilot."],
      ["Statistical modelling", "GARCH parameter estimation via QMLE; quantile regression and multiplier bootstrap in my CV skillset."],
      ["Customer profiling", "Profiling and product matching across 17 township branches at China Telecom."],
    ],
  },
  {
    group: "Tools",
    items: [
      ["Cursor", "Part of my CV-listed toolset for AI engineering and deployment work."],
      ["n8n", "Part of my CV-listed toolset for AI engineering and deployment work."],
      ["make.com", "Part of my CV-listed toolset for AI engineering and deployment work."],
      ["AWS Bedrock", "Part of my CV-listed toolset for AI engineering and deployment work."],
      ["OpenCV", "Part of my CV-listed toolset, next to visual table recognition work."],
      ["Kaggle", "Part of my CV-listed toolset for data analysis and modelling practice."],
    ],
  },
] as const
