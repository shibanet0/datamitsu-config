## Documentation Policy

Documentation is required for every user-facing change. Update it in the same PR/commit:

- **User-facing features:** add examples and guides.
- **API changes:** update reference docs.
- **CLI commands:** update the command reference.
- **Configuration options:** update the config reference.
- **Breaking changes:** document the migration path.

### Documentation Quality

- Review documentation as rigorously as code for clarity, accuracy, and completeness.
- Check that the documentation uses the same term for the same concept. Do not switch terms just for variety.
- Check that each quick start ends with a result the reader can observe and explains how to recognize it. A successful command alone does not show that the feature works.
- Check that a task guide shows only the choices its task needs and links to the authoritative reference for the full list of options or presets instead of duplicating it.
- Before a guide asks readers to make a choice, check that it has explained the concepts they need to decide or explicitly listed them as prerequisites.
- **Test every code example before merging.**

### Diagrams

- Use Mermaid for architectural diagrams. Keep diagrams as code, and prefer them to long explanations of flows, architecture, or data pipelines.

### llms.txt Maintenance

If the project provides an `llms.txt` file (via its website or raw git URL, per [llmstxt.org](https://llmstxt.org/)):

- Keep it aligned with the documentation structure, with valid links to existing pages.
- Update it when adding major sections, packages, or resources; omit internal and draft documentation links.
