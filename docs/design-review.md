# Design comparisons in Toru

A scoped final answer can offer two or three PNGs for a decision on the work stage. The conversation carries only a link to the comparison and a saved choice. Selecting does not edit source files, send a new prompt, approve a tool, or deploy.

The runner is given a unique `output/design-variants/<execution-or-request-id>/` directory when a design request is started in a Drop. It can append one fenced `toru-design-v1` JSON object to its final response:

    {"title":"Dark surfaces","options":[
      {"label":"Graphite","path":"output/design-variants/<execution-or-request-id>/graphite.png","caption":"Warm neutral"},
      {"label":"Night Water","path":"output/design-variants/<execution-or-request-id>/water.png","caption":"Deep green"}
    ]}

The marker does not authorize a tool or add file permissions. A candidate must match a write in that request or be an actual PNG in the request-specific folder after an observed render command. The native bridge resolves the registered folder and checks its safe relative path, type, size, and content hash. The Markdown payload never determines a project ID. Chat and local state store a relative path and hash, not PNG bytes. Changed or inaccessible files cannot become the visible selected version. Runs without supported tools, an authorized Drop, or verified variants show no comparison card.
