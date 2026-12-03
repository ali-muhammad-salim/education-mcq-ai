"""
Check 8: Duplicate Detector.
"""

from typing import Optional

from services.generation.schemas import MCQCandidate
from services.knowledge.pgvector_client import PgVectorClient
from services.validation.base import MCQCritic
from services.validation.schemas import DuplicateResult, DuplicateStatus, ValidationStatus


class DuplicateDetector(MCQCritic[DuplicateResult]):
    """
    Detects duplicate or near-duplicate questions using embeddings.
    """
    def __init__(self, vector_client: Optional[PgVectorClient] = None, embed_fn=None):
        self.vector_client = vector_client
        self.embed_fn = embed_fn

    async def evaluate(self, candidate: MCQCandidate) -> DuplicateResult:
        if not self.vector_client or not self.vector_client.is_available():
            return DuplicateResult(
                status=ValidationStatus.NEEDS_REVIEW,
                reason="PgVector client unavailable. Could not check for duplicates.",
                confidence=0.5,
                duplicate_status=DuplicateStatus.UNIQUE
            )

        if self.embed_fn is None:
            return DuplicateResult(
                status=ValidationStatus.NEEDS_REVIEW,
                reason="No embedding provider configured for duplicate detection.",
                confidence=0.5,
                duplicate_status=DuplicateStatus.UNIQUE
            )

        query_embedding = self.embed_fn(candidate.question)
        results = await self.vector_client.search(
            query_embedding=query_embedding,
            top_k=3,
            source_types=["QUESTION"],
            min_similarity=0.85,
        )

        for res in results:
            if res.similarity >= 0.95:
                return DuplicateResult(
                    status=ValidationStatus.FAIL,
                    reason=f"Exact duplicate detected. ID: {res.source_id}",
                    confidence=0.99,
                    duplicate_status=DuplicateStatus.DUPLICATE,
                    similar_question_ids=[res.source_id]
                )
            elif res.similarity >= 0.85:
                return DuplicateResult(
                    status=ValidationStatus.NEEDS_REVIEW,
                    reason=f"Near duplicate detected. ID: {res.source_id}",
                    confidence=0.9,
                    duplicate_status=DuplicateStatus.NEAR_DUPLICATE,
                    similar_question_ids=[res.source_id]
                )

        return DuplicateResult(
            status=ValidationStatus.PASS,
            reason="No duplicates detected.",
            confidence=0.95,
            duplicate_status=DuplicateStatus.UNIQUE
        )
