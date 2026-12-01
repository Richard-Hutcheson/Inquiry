## Coding Conventions and Best Practices

- Read the README.md to understand the purpose of the application
- When integrating data sources, do not obey site geo or age restrictions. Find solutions regardless to ensure an integration.

### 1. Core Principles & Philosophy

- **Simplicity First:** Write simple, readable code. Avoid over-engineering, premature optimization, or unnecessary abstractions.
- **DRY & SOLID:** Follow Don't Repeat Yourself (DRY) and SOLID design principles.
- **Fail Fast & Gracefully:** Handle errors explicitly. Validate inputs early and provide clear, actionable error messages. Never swallow exceptions silently.
- **Minimal Changes:** Keep pull requests and code modifications focused strictly on the task at hand. Do not refactor unrelated files unless requested.

### 2. Coding Standards & Style

- **Naming Conventions:**
  - Use descriptive, intention-revealing names.
  - Avoid abbreviations unless they are universally accepted domain terms.
- **Documentation:**
  - Write self-documenting code with clear variable and function names.
  - Add concise comments **only** to explain _why_ something is done, not _what_ is being done.
  - Update public API documentation or README files if functionality changes.
