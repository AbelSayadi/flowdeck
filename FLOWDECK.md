# FlowDeck — Product & Development Blueprint

**Project type:** Personal modular Windows desktop platform  
**Owner:** Single user (personal use)  
**Status:** Development blueprint  
**Primary goal:** Build a customizable platform that helps me organize my digital life, improve my workflow, automate repetitive tasks, and add new capabilities whenever I need them.

---

# 1. Product Vision

FlowDeck is a personal, expandable desktop toolbox.

It is not a SaaS product, social platform, or conventional task manager. It is a private application built specifically around my needs.

I want one place where I can:

- Organize my tools and workflows.
- Launch applications, files, folders, and actions.
- Add or import new modules.
- Create custom tools for my own needs.
- Automate repetitive computer tasks.
- Use AI agents to help plan and execute tasks.
- Keep everything organized in customizable workspaces.

The platform should grow over time. I should be able to add a new module without redesigning or rebuilding the entire application.

**Core principle: FlowDeck should perform useful actions, not merely display information.**

# 2. Product Principles

1. Local-first: my data stays on my computer by default.
2. Personal: designed for one user, not multiple accounts.
3. Modular: functionality is added through independent modules.
4. Expandable: new capabilities can be added without rewriting the core.
5. Action-oriented: prioritize useful tools and automation.
6. AI-assisted: agents can use approved tools to help complete tasks.
7. Cost-conscious: avoid recurring infrastructure and unnecessary AI API costs.
8. Simple to maintain: prefer reliable, understandable architecture over excessive abstraction.
9. Privacy-conscious: no telemetry or data uploads by default.
10. User-controlled: I approve sensitive actions and can undo operations where possible.

# 3. Platform and Technology

Build a native Windows desktop application.

Recommended stack:

- Desktop shell: Tauri 2
- Frontend: React + TypeScript
- Build tool: Vite
- Styling: Tailwind CSS
- UI components: shadcn/ui where appropriate
- Icons: Lucide React
- Native functionality: Rust
- Local database: SQLite
- Frontend state: Zustand or another lightweight state solution
- Data validation: Zod on the frontend; validate again in Rust where necessary
- Version control: Git

Use stable, compatible versions of dependencies.

Do not introduce a server, hosting, Supabase, cloud database, authentication system, or subscription infrastructure.

The application should work offline for all non-AI features.

AI functionality should be optional and must not be required for the core application.

# 4. Application Structure

Organize the application into these major areas:

## Core

Responsible for:

- Application startup and lifecycle
- Navigation
- Dashboard
- Workspace management
- Module registry
- Module installation and configuration
- Global search and command palette
- Settings
- Local data management
- Notifications and execution history

## Modules

Independent tools that add functionality to FlowDeck.

Each module should have:

- Unique ID
- Name and description
- Version
- Icon
- Category
- UI entry point
- Optional settings
- Optional commands/actions
- Optional permissions
- Optional AI tools

## Workflow Engine

Connects module actions into repeatable workflows.

## AI Runtime

Provides optional AI assistants and agents that can use approved FlowDeck tools.

Keep these systems logically separated. Do not build one giant component or tightly couple every module to the dashboard.

# 5. Frontend Pages and Navigation

## Main Sidebar

- Dashboard
- Workspaces
- Modules
- Workflows
- AI Assistant
- Ideas Vault
- Activity / History
- Settings

The sidebar should be compact, collapsible, and customizable.

Allow modules to appear as sidebar items when enabled.

## Dashboard

The main home screen.

Features:

- Customizable module cards
- Pinned tools and actions
- Favorite modules
- Recent activity
- Recent workflows
- Quick launch
- Workspace selector
- Add module button
- Add widget button
- Optional clock, date, or focus widget

Dashboard cards should be movable and resizable where practical.

Users should be able to hide, remove, or rearrange cards.

## Workspaces

Separate environments for different activities.

Examples:

- Personal
- GameVFXDB
- Freelance
- Learning
- Media
- Development

Each workspace can have:

- Its own dashboard layout
- Pinned modules
- Shortcuts
- Favorite workflows
- Notes or project context
- Optional startup actions

Workspace switching should be fast.

## Module Manager

A central place to manage all installed modules.

Features:

- Browse installed modules
- Search modules
- Enable / disable modules
- Open module
- Configure module
- Import module
- Export module
- View module details
- View version and permissions
- Remove module

Show built-in modules separately from imported or custom modules.

## Workflows

A dedicated page to create, edit, organize, and execute workflows.

## AI Assistant

A conversational interface for interacting with FlowDeck tools and agents.

## Ideas Vault

A simple place to capture future module ideas.

Features:

- Add idea
- Edit idea
- Delete idea
- Categorize ideas
- Mark as planned, in progress, or completed
- Convert an idea into a development task

Keep this simple.

## Activity / History

Show:

- Recently executed actions
- Workflow runs
- AI task history
- Module activity
- Errors and failed operations

Allow users to inspect results and undo supported operations.

## Settings

Sections:

- Appearance
- Dashboard
- Workspaces
- Modules
- Shortcuts
- AI providers
- Privacy and permissions
- Storage and backups
- Application behavior

# 6. UI and UX Design

## Visual direction

Modern, clean, premium desktop productivity interface.

Use:

- Dark theme as the default
- Neutral dark surfaces
- Subtle borders
- Restrained accent color
- Clear typography
- Compact but comfortable spacing
- Rounded corners used consistently
- Lucide icons
- Subtle hover and transition effects

Avoid:

- Excessive gradients
- Excessive glassmorphism
- Decorative animations
- Huge empty hero sections
- Overly colorful cards
- Mobile-app-style layouts that waste desktop space

The interface should feel like a personal command center.

## Layout

- Compact left sidebar
- Main content area
- Optional contextual panel
- Responsive desktop layout
- Keyboard-friendly interactions

## Interaction principles

- Global keyboard shortcut to open FlowDeck
- Search and command palette accessible from anywhere
- Quick actions should require minimal clicks
- Drag-and-drop where useful
- Clear empty states
- Clear loading and error states
- Confirm destructive actions
- Support keyboard navigation
- Preserve user layout and preferences

Use a consistent design system with reusable components.

# 7. Module System

The module system is the foundation of FlowDeck.

A module should be an independent capability that can be added to the platform.

Examples:

- File Organizer
- Clipboard Manager
- Media Converter
- Project Tracker
- Quick Notes
- File Search
- Workflow Tools
- AI Assistant
- Custom Utilities

## Module lifecycle

A module can be:

1. Discovered
2. Imported or installed
3. Validated
4. Enabled
5. Configured
6. Used
7. Disabled
8. Updated or removed

## Module types

### Built-in modules

Included with FlowDeck.

### Custom modules

Created specifically for my personal needs.

### Imported modules

Imported from a local folder or ZIP package.

## Module manifest

Each module should have a manifest containing:

- ID
- Name
- Version
- Description
- Author
- Category
- Entry point
- Settings schema
- Commands/actions
- Permissions
- Optional dependencies

Use a simple, documented module contract.

Do not build a public marketplace or complex plugin ecosystem in the MVP.

## Module security

Do not allow imported modules to execute arbitrary code with unrestricted access by default.

Validate manifests and module files.

Use explicit permissions for sensitive capabilities such as:

- File access
- Shell commands
- Network access
- Application launching
- System changes

Show permissions before installing or enabling a module.

# 8. Built-in Module Ideas

These are potential modules, not all MVP requirements.

## Productivity

- Quick Notes
- Clipboard History
- Snippet Manager
- Task Manager
- Focus Timer
- Decision Journal
- Personal Knowledge Library
- Learning Tracker

## File Tools

- File Search
- Batch Rename
- File Organizer
- Duplicate Finder
- Folder Size Analyzer
- File Metadata Inspector
- File Comparison
- Batch File Operations

## Media Tools

- Image Converter
- Video Converter
- Audio Converter
- Image Resizer
- Video Metadata Inspector
- Contact Sheet Generator
- Frame Extractor

## Workflow Tools

- App Launcher
- Folder Launcher
- Workspace Launcher
- Session Snapshot
- Session Restore
- Quick Actions
- Workflow Builder
- Automation Manager

## Development Tools

- Git Helper
- Project Launcher
- Local Server Launcher
- Code Snippet Library
- Project Notes
- Development Workspace Manager

Build modules only when they provide actual value.

# 9. Workflow Engine

A workflow combines multiple actions into a repeatable process.

Example:

**Start a GameVFXDB session**

1. Open the project folder.
2. Open the browser admin page.
3. Open the upload folder.
4. Launch the required tools.
5. Start a timer.

## Workflow features

- Create workflow
- Edit workflow
- Duplicate workflow
- Delete workflow
- Run workflow
- Pause or cancel workflow
- View execution history
- Save reusable actions

## Workflow actions

- Open application
- Open file or folder
- Run approved command
- Execute module action
- Copy text
- Wait
- Show notification
- Ask for user input
- Conditional action
- Repeat action

Start with a simple sequential workflow builder.

Do not build a complex visual node editor until the basic engine works.

# 10. AI Assistant and Agent System

AI should be an optional capability, not a requirement for using FlowDeck.

## AI goals

The assistant should eventually help me:

- Understand what I want to accomplish
- Break tasks into steps
- Select appropriate modules
- Create workflows
- Search files
- Organize information
- Execute approved actions
- Explain results
- Recover from errors

## Agent architecture

Start with one orchestrator agent.

The agent should:

1. Receive a user request.
2. Understand the goal and constraints.
3. Create a plan.
4. Select available tools.
5. Validate tool inputs.
6. Ask for approval when necessary.
7. Execute actions.
8. Verify results.
9. Report completion or failure.

Do not start with multiple autonomous agents.

## Tool interface

Modules may expose tools to the AI runtime.

Examples:

- search_files
- get_folder_contents
- preview_file_operations
- rename_files
- move_files
- open_application
- run_workflow
- create_note
- search_knowledge

The AI should use defined tools instead of directly manipulating the application database or executing unrestricted code.

## AI providers

Support a provider adapter architecture so different models can be connected later.

Potential providers:

- Gemini API
- Anthropic API
- OpenAI-compatible APIs
- Local models through Ollama or compatible local endpoints

Do not hardcode one provider into the core.

Do not require a paid API for each module, workflow, or creation.

AI usage should be transparent and user-configurable.

## AI safety

- Require approval for destructive actions.
- Restrict file operations to approved locations where possible.
- Never execute arbitrary shell commands without permission.
- Validate tool arguments.
- Log actions.
- Provide cancellation.
- Provide undo for supported operations.
- Never expose API keys in frontend code or logs.

# 11. Local Data and Storage

Use SQLite for structured local data.

Potential tables:

- settings
- workspaces
- workspace_layouts
- modules
- module_settings
- workflows
- workflow_actions
- ideas
- activity_history
- ai_conversations
- ai_tasks

Use migrations for schema changes.

Store large files outside the database.

Use the operating system's application data directory.

Provide a simple backup and restore mechanism in a later phase.

# 12. Privacy and Security

FlowDeck is a personal local application.

Requirements:

- No account system
- No cloud backend by default
- No telemetry by default
- No unnecessary network requests
- Local data remains local
- API keys stored securely
- Validate imported modules
- Restrict native permissions
- Confirm destructive operations
- Keep an activity log
- Support data export and deletion

# 13. Development Phases

Implement one phase at a time.

Do not build the entire application in one large operation.

## Phase 0 — Project Setup

- Inspect development environment
- Create Git repository
- Scaffold Tauri 2 + React + TypeScript
- Configure Vite
- Configure Rust backend
- Install minimal dependencies
- Verify desktop app launches

Deliverable: working Windows desktop application.

## Phase 1 — FlowDeck Core

- Main application shell
- Sidebar navigation
- Dashboard
- Dark theme
- Reusable UI components
- Settings page
- Local persistence
- Ideas Vault

Deliverable: usable personal desktop shell.

## Phase 2 — Module Foundation

- Module registry
- Module manifest
- Module interface
- Built-in sample modules
- Module Manager
- Enable / disable modules
- Module settings
- Module navigation

Deliverable: working modular application.

## Phase 3 — First Useful Modules

Implement a small selection:

- App and Folder Launcher
- Quick Notes
- File Search
- Session Snapshot
- Ideas Vault integration

Deliverable: FlowDeck becomes useful for everyday work.

## Phase 4 — Workflow Engine

- Workflow data model
- Action registry
- Sequential execution
- Workflow editor
- Workflow runner
- Execution history
- Error handling
- Cancellation

Deliverable: repeatable personal workflows.

## Phase 5 — AI Assistant

- AI provider interface
- Provider settings
- Chat interface
- Tool calling
- Task planning
- Approval system
- Execution history
- One orchestrator agent

Deliverable: AI can use FlowDeck's approved tools.

## Phase 6 — Module Import and Customization

- Import modules from local folders or ZIP
- Validate manifests
- Module permissions
- Enable / disable imported modules
- Export modules
- Module documentation
- Basic custom module template

Deliverable: FlowDeck can grow beyond built-in features.

## Phase 7 — Advanced Automation

- Triggers
- Scheduled workflows
- File system events
- Conditional actions
- Workflow variables
- Local model support
- Specialized agent profiles
- Optional MCP integration

Deliverable: advanced personal automation platform.

## Phase 8 — Polish and Release

- Performance improvements
- UI refinement
- Error handling
- Security review
- Automated tests
- Backup and restore
- Windows installer
- Application icon
- Documentation

Deliverable: stable personal FlowDeck release.

# 14. Development Rules for Gemini

You are the lead developer responsible for implementing FlowDeck.

I am the product owner. I want you to handle the technical implementation rather than asking me to manually write code or create files.

## Working style

- Work phase by phase.
- Start with the requested phase only.
- Inspect the project before modifying it.
- Make sensible technical decisions independently.
- Use your available tools to create and edit files.
- Install dependencies when needed.
- Run the application and tests.
- Fix errors before declaring completion.
- Explain important decisions briefly.
- Ask me only when a decision requires my preference or approval.

## Code quality

- Keep the architecture modular.
- Avoid unnecessary dependencies.
- Avoid premature abstraction.
- Use TypeScript properly.
- Keep Rust functionality separated from frontend UI.
- Use consistent naming.
- Keep components reasonably small.
- Add tests for important logic.
- Do not create placeholder features that appear functional but are not.

## Git

- Use Git from the beginning.
- Make logical commits after stable milestones.
- Do not overwrite existing work without checking.
- Keep the project in a runnable state.

## Verification

At the end of each phase:

1. Run the relevant build.
2. Run tests.
3. Launch the application when applicable.
4. Verify the implemented features.
5. Report what works.
6. Report remaining issues.
7. Stop and wait for my approval before starting the next phase.

# 15. First Instruction

Read this entire document.

Inspect the current project folder and environment.

Create a concise implementation plan for Phase 0 only.

Do not begin later phases.

If the project folder is empty, scaffold the application and verify that the native Windows desktop window launches successfully.

I want to build FlowDeck gradually, with you handling the implementation and me reviewing the results.

**The first goal is a working foundation—not a giant unfinished application.**