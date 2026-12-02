from typing import Literal

from pydantic import BaseModel, Field


class RefactorOutputSchema(BaseModel):
    # Field descriptions are passed directly to Gemini's structured JSON schema
    detected_language: str = Field(
        description="Detected language or manifest format (e.g., Python, TypeScript, requirements.txt, package.json)."
    )
    detected_framework: str = Field(
        description="Detected framework or runtime (e.g., FastAPI, Flask, React, Express, Standard Library)."
    )
    refactored_code: str = Field(
        description="Complete, runnable refactored code or updated dependency file with no placeholders or truncation."
    )
    summary: str = Field(
        description="Concise executive summary of refactoring improvements and dependency migrations applied."
    )
    changes_made: list[str] = Field(
        description="Specific structural, security, typing, performance, and syntax improvements made."
    )
    dependency_migrations: list[str] = Field(
        description="Deprecated packages, SDKs, or APIs migrated to modern equivalents (e.g., 'old -> new: reason')."
    )
    breaking_changes_and_risks: list[str] = Field(
        description="Potential breaking changes, behavioral differences, or edge cases requiring developer review."
    )
    verification_steps: list[str] = Field(
        description="Concrete CLI commands or test checks recommended to verify the refactored output."
    )
    confidence_score: int = Field(
        description="Confidence score between 1 and 100 indicating safety and completeness of the refactoring."
    )


class CodeRefactorRequest(BaseModel):
    code: str = ""
    filename: str = "snippet.py"
    mode: Literal["full_autonomous", "refactor", "migrate_dependencies"] = "full_autonomous"
    target_stack: str = "Latest stable LTS & modern best practices"
    custom_instructions: str = ""
    nvidia_model: str = ""
    nvidia_api_key: str = ""


class GitHubInspectRequest(BaseModel):
    url: str = ""


class GitHubFetchFileRequest(BaseModel):
    owner: str = Field(..., min_length=1)
    repo: str = Field(..., min_length=1)
    branch: str = Field(..., min_length=1)
    path: str = Field(..., min_length=1)