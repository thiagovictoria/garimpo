// Estudo: temas e ferramentas. A lista de ferramentas e uma sugestao: edite a vontade (regex sem acento, minusculo).
const sem = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export const TEMAS = ["Engenharia de dados", "Ciência de dados", "Machine learning", "IA"];
const TERMOS = {
  "Ciência de dados": ["cientista de dados", "ciencia de dados", "data scientist", "data science"],
  "Engenharia de dados": ["engenheiro de dados", "engenheira de dados", "engenheiro a de dados", "engenharia de dados", "data engineer", "data engineering", "dataops"],
  "Machine learning": ["machine learning", "aprendizado de maquina", "ml engineer", "mlops"],
  "IA": ["ai engineer", "engenheiro de ia", "engenheira de ia", "engenheiro de inteligencia artificial", "inteligencia artificial", "ia generativa", "generative ai", "genai", "llm", "prompt engineer"],
};
// mesma ordem do robo (robo/coletar_vagas.py): ciencia, engenharia, machine learning, IA
const ORDEM = ["Ciência de dados", "Engenharia de dados", "Machine learning", "IA"];
export function temaDoTitulo(titulo) {
  const t = " " + sem(titulo).replace(/[^a-z0-9&]+/g, " ").trim() + " ";
  return ORDEM.find((n) => TERMOS[n].some((x) => t.includes(" " + x + " "))) || null;
}

// categorias -> ferramentas (nome, regex)
const F = (nome, rx) => ({ nome, rx: new RegExp(rx, "i") });
export const CATEGORIAS = [
  ["Linguagens", [F("Python", "\\bpython\\b"), F("SQL", "\\bsql\\b|\\bt-?sql\\b|\\bpostgres|\\bmysql"), F("Scala", "\\bscala\\b"), F("Java", "\\bjava\\b"), F("R", "\\blinguagem r\\b|\\br studio\\b|\\brstudio\\b|\\bem r\\b")]],
  ["Processamento e orquestração", [F("Spark / PySpark", "\\bspark\\b|\\bpyspark\\b"), F("Airflow", "\\bairflow\\b"), F("dbt", "\\bdbt\\b"), F("Kafka", "\\bkafka\\b"), F("Databricks", "\\bdatabricks\\b"), F("Flink", "\\bflink\\b"), F("Dagster / Prefect", "\\bdagster\\b|\\bprefect\\b"), F("ETL / ELT", "\\betl\\b|\\belt\\b")]],
  ["Armazenamento e nuvem", [F("AWS", "\\baws\\b|amazon web services|\\bs3\\b|\\bredshift\\b|\\bglue\\b"), F("Azure", "\\bazure\\b|\\bsynapse\\b|data factory"), F("GCP", "\\bgcp\\b|google cloud|\\bbigquery\\b"), F("Snowflake", "\\bsnowflake\\b"), F("BigQuery", "\\bbigquery\\b"), F("Delta Lake / Lakehouse", "delta lake|lakehouse|\\biceberg\\b|\\bhudi\\b"), F("Data Warehouse", "data warehouse|\\bdw\\b|\\bdwh\\b")]],
  ["Infra e DevOps", [F("Docker", "\\bdocker\\b"), F("Kubernetes", "\\bkubernetes\\b|\\bk8s\\b"), F("Terraform", "\\bterraform\\b"), F("Git / CI-CD", "\\bgit\\b|\\bci/?cd\\b|github actions|gitlab"), F("Linux", "\\blinux\\b")]],
  ["Modelagem e BI", [F("Modelagem dimensional", "modelagem dimensional|star schema|data modeling|modelagem de dados"), F("Power BI", "power ?bi"), F("Tableau", "\\btableau\\b"), F("NoSQL", "\\bnosql\\b|\\bmongodb\\b|\\bcassandra\\b|\\bredis\\b")]],
  ["Bibliotecas de ML", [F("scikit-learn", "scikit|sklearn"), F("TensorFlow", "\\btensorflow\\b"), F("PyTorch", "\\bpytorch\\b"), F("Pandas / NumPy", "\\bpandas\\b|\\bnumpy\\b"), F("XGBoost / LightGBM", "xgboost|lightgbm")]],
  ["Produção (MLOps)", [F("MLflow", "\\bmlflow\\b"), F("MLOps", "\\bmlops\\b"), F("SageMaker / Vertex", "sagemaker|vertex ai"), F("Feature store", "feature store")]],
  ["IA generativa", [F("LLM", "\\bllms?\\b|large language"), F("LangChain / LlamaIndex", "langchain|llamaindex|llama index"), F("RAG", "\\brag\\b|retrieval"), F("OpenAI / GPT", "openai|\\bgpt\\b|chatgpt"), F("Vetores (banco)", "vector (db|database|store)|pinecone|\\bfaiss\\b|pgvector|banco vetorial")]],
];

// conta, por tema, em quantas vagas cada ferramenta aparece. vagas: [{tema, descricao}]
export function contarFerramentas(vagas) {
  const out = {};
  for (const tema of TEMAS) {
    const doTema = vagas.filter((v) => v.tema === tema && v.descricao);
    const cats = CATEGORIAS.map(([cat, fer]) => [cat, fer.map((f) => ({ nome: f.nome, n: doTema.filter((v) => f.rx.test(sem(v.descricao))).length })).filter((f) => f.n > 0).sort((a, b) => b.n - a.n)]).filter(([, l]) => l.length);
    out[tema] = { total: doTema.length, cats };
  }
  return out;
}
