"""
知识图谱生成Agent — 基于 stair-lab/kg-gen
适配 DeepSeek API，通过环境变量配置 DSPy 路由
"""
import os
import json
from app.config import settings

# 在导入 kg_gen 之前设置环境变量，确保 DSPy/litellm 路由到 DeepSeek
os.environ["OPENAI_API_KEY"] = settings.deepseek_api_key
os.environ["OPENAI_API_BASE"] = settings.deepseek_base_url
os.environ["OPENAI_BASE_URL"] = settings.deepseek_base_url


class KGAgent:
    """知识图谱生成Agent"""

    def __init__(self):
        self.model = settings.deepseek_model
        self.api_key = settings.deepseek_api_key
        self.api_base = settings.deepseek_base_url

    def generate(self, text: str, context: str = "") -> dict:
        """从文本生成知识图谱"""
        if not text or not text.strip():
            return {"error": "文本为空", "entities": [], "relations": [], "edges": []}

        try:
            from kg_gen import KGGen

            kg = KGGen(
                model=f"openai/{self.model}",
                api_key=self.api_key,
                api_base=self.api_base,
                temperature=0.0,
                max_tokens=8000,
            )

            graph = kg.generate(
                input_data=text,
                context=context,
                deduplication_method=None,  # Skip dedup for faster results
            )

            return self._graph_to_dict(graph)

        except ImportError:
            return {"error": "kg-gen 未安装，请运行 pip install -e d:/软件杯/kg-gen"}
        except Exception as e:
            # Fallback: use simple OpenAI call
            return self._fallback_generate(text)

    def _fallback_generate(self, text: str) -> dict:
        """备用方案：直接用 OpenAI client 提取实体和关系"""
        try:
            from openai import OpenAI
            client = OpenAI(api_key=self.api_key, base_url=self.api_base)

            # Extract entities
            ep = f"""从以下文本提取所有关键实体（概念、人物、技术等）。返回JSON数组。
示例: ["Python","机器学习","神经网络"]
文本: {text[:3000]}"""
            er = client.chat.completions.create(
                model=self.model, temperature=0,
                messages=[{"role":"system","content":"只返回JSON数组"},{"role":"user","content":ep}],
                max_tokens=2000)
            ec = er.choices[0].message.content.strip()
            if "```" in ec: ec = ec.split("```")[1].split("```")[0].strip()
            entities = json.loads(ec) if ec.startswith("[") else []

            if not entities:
                return {"entities": [], "relations": [], "edges": [], "entity_count": 0, "relation_count": 0}

            # Extract relations
            rp = f"""基于实体列表和文本提取关系三元组[主语,谓语,宾语]。
实体: {json.dumps(entities, ensure_ascii=False)}
文本: {text[:3000]}
只返回JSON数组: [["主语","谓语","宾语"],...]"""
            rr = client.chat.completions.create(
                model=self.model, temperature=0,
                messages=[{"role":"system","content":"只返回JSON数组"},{"role":"user","content":rp}],
                max_tokens=4000)
            rc = rr.choices[0].message.content.strip()
            if "```" in rc: rc = rc.split("```")[1].split("```")[0].strip()
            relations_raw = json.loads(rc) if rc.startswith("[") else []

            relations = []
            edges = []
            for r in relations_raw:
                if isinstance(r, list) and len(r) == 3:
                    relations.append({"subject": str(r[0]), "predicate": str(r[1]), "object": str(r[2])})
                    edges.append({"source": str(r[0]), "target": str(r[2]), "label": str(r[1])})

            return {
                "entities": [str(e) for e in entities],
                "relations": relations, "edges": edges,
                "entity_count": len(entities), "relation_count": len(relations),
            }
        except Exception as e:
            return {"error": f"生成失败: {str(e)}", "entities": [], "relations": [], "edges": []}

    @staticmethod
    def _graph_to_dict(graph) -> dict:
        entities = list(graph.entities) if graph.entities else []
        relations = []
        edges = []
        for rel in (graph.relations or []):
            if len(rel) == 3:
                relations.append({"subject": rel[0], "predicate": rel[1], "object": rel[2]})
                edges.append({"source": rel[0], "target": rel[2], "label": rel[1]})
        return {
            "entities": entities, "relations": relations, "edges": edges,
            "entity_count": len(entities), "relation_count": len(relations),
        }
