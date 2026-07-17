from typing import TypedDict, Annotated
from operator import add
from langgraph.graph import StateGraph, END

class OrchestratorState(TypedDict):
    """Shared state passed between agents"""
    user_id: int
    knowledge_points: Annotated[list, add]
    resource_types: list[str]
    difficulty: str
    profile: dict
    conversation: str
    resources: Annotated[list, add]
    learning_path: dict
    tutoring_question: str
    tutoring_answer: str
    phase: str  # "learn" | "tutor"


class AgentOrchestrator:
    """Central orchestrator for the multi-agent learning system"""

    def __init__(self):
        self.graph = self._build_graph()

    def _build_graph(self) -> StateGraph:
        workflow = StateGraph(OrchestratorState)

        # Add all agent nodes
        workflow.add_node("profile", self._run_profile_agent)
        workflow.add_node("doc", self._run_doc_agent)
        workflow.add_node("quiz", self._run_quiz_agent)
        workflow.add_node("code", self._run_code_agent)
        workflow.add_node("multimodal", self._run_multimodal_agent)
        workflow.add_node("path", self._run_path_agent)
        workflow.add_node("tutor", self._run_tutor_agent)

        # Set entry point
        workflow.set_entry_point("profile")

        # After profile → parallel generation (doc, quiz, code run concurrently)
        workflow.add_edge("profile", "doc")
        workflow.add_edge("profile", "quiz")
        workflow.add_edge("profile", "code")

        # After generation → multimodal (needs doc content)
        workflow.add_edge("doc", "multimodal")
        workflow.add_edge("quiz", "multimodal")
        workflow.add_edge("code", "multimodal")

        # After multimodal → path planning
        workflow.add_edge("multimodal", "path")

        # After path → end (or tutoring if in tutor mode)
        workflow.add_conditional_edges(
            "path",
            self._decide_next,
            {"tutor": "tutor", "end": END}
        )

        # After tutoring → end
        workflow.add_edge("tutor", END)

        return workflow.compile()

    def _decide_next(self, state: OrchestratorState) -> str:
        if state.get("phase") == "tutor" and state.get("tutoring_question"):
            return "tutor"
        return "end"

    # Agent runner methods

    def _run_profile_agent(self, state: OrchestratorState) -> dict:
        from app.agents.profile_agent import ProfileAgent
        agent = ProfileAgent()
        if state.get("conversation"):
            result = agent.run({"conversation": state["conversation"]})
        else:
            result = agent.run({"conversation": str(state.get("knowledge_points", []))})
        return {"profile": result.get("profile", {})}

    def _run_doc_agent(self, state: OrchestratorState) -> dict:
        try:
            from app.agents.doc_agent import DocAgent
            agent = DocAgent()
            result = agent.run({
                "profile": state.get("profile", {}),
                "knowledge_points": state.get("knowledge_points", []),
                "difficulty": state.get("difficulty", "intermediate"),
                "resources": [],
            })
            return {"resources": result.get("resources", [])}
        except ImportError:
            return {"resources": [{"type": "doc", "title": "文档生成待实现", "content": "", "generated_by": "doc_agent"}]}

    def _run_quiz_agent(self, state: OrchestratorState) -> dict:
        from app.agents.quiz_agent import QuizAgent
        agent = QuizAgent()
        result = agent.run({
            "profile": state.get("profile", {}),
            "knowledge_points": state.get("knowledge_points", []),
            "difficulty": state.get("difficulty", "intermediate"),
            "resources": [],
        })
        return {"resources": result.get("resources", [])}

    def _run_code_agent(self, state: OrchestratorState) -> dict:
        try:
            from app.agents.code_agent import CodeAgent
            agent = CodeAgent()
            result = agent.run({
                "profile": state.get("profile", {}),
                "knowledge_points": state.get("knowledge_points", []),
                "difficulty": state.get("difficulty", "intermediate"),
                "resources": [],
            })
            return {"resources": result.get("resources", [])}
        except ImportError:
            return {"resources": [{"type": "code", "title": "代码案例待实现", "content": "", "generated_by": "code_agent"}]}

    def _run_multimodal_agent(self, state: OrchestratorState) -> dict:
        from app.agents.multimodal_agent import MultimodalAgent
        agent = MultimodalAgent()
        result = agent.run({
            "knowledge_points": state.get("knowledge_points", []),
            "profile": state.get("profile", {}),
            "resources": state.get("resources", []),
        })
        return {"resources": result.get("resources", [])}

    def _run_path_agent(self, state: OrchestratorState) -> dict:
        from app.agents.path_agent import PathAgent
        agent = PathAgent()
        result = agent.run({
            "profile": state.get("profile", {}),
            "resources": state.get("resources", []),
        })
        return {"learning_path": result.get("learning_path", {})}

    def _run_tutor_agent(self, state: OrchestratorState) -> dict:
        try:
            from app.agents.tutor_agent import TutorAgent
            agent = TutorAgent()
            result = agent.run({
                "question": state.get("tutoring_question", ""),
                "profile": state.get("profile", {}),
                "resources": state.get("resources", []),
            })
            return {"tutoring_answer": result.get("tutoring_answer", "")}
        except ImportError:
            return {"tutoring_answer": "智能辅导模块即将上线"}

    # Public API

    def run_learn_workflow(self, user_id: int, knowledge_points: list[str],
                           resource_types: list[str], difficulty: str = "intermediate",
                           conversation: str = "") -> dict:
        """Run the full learning resource generation workflow"""
        initial_state: OrchestratorState = {
            "user_id": user_id,
            "knowledge_points": knowledge_points,
            "resource_types": resource_types,
            "difficulty": difficulty,
            "conversation": conversation,
            "profile": {},
            "resources": [],
            "learning_path": {},
            "tutoring_question": "",
            "tutoring_answer": "",
            "phase": "learn",
        }
        result = self.graph.invoke(initial_state)
        return {
            "profile": result.get("profile", {}),
            "resources": result.get("resources", []),
            "learning_path": result.get("learning_path", {}),
        }

    def run_tutor_workflow(self, user_id: int, question: str,
                           profile: dict = None, resources: list = None) -> dict:
        """Run the tutoring workflow"""
        initial_state: OrchestratorState = {
            "user_id": user_id,
            "knowledge_points": [],
            "resource_types": [],
            "difficulty": "intermediate",
            "conversation": "",
            "profile": profile or {},
            "resources": resources or [],
            "learning_path": {},
            "tutoring_question": question,
            "tutoring_answer": "",
            "phase": "tutor",
        }
        result = self.graph.invoke(initial_state)
        return {"answer": result.get("tutoring_answer", "")}


# Singleton
orchestrator = AgentOrchestrator()
