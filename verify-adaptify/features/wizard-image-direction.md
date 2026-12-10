# wizard-image-direction

Setup wizard brand step: style references on the AI-generated card and in its settings modal, and a "What should change?" note that the backend rewrites into `customImagePrompt`, which claims one example run inside the 3-update cap.

- Seed: `seeds/wizard-image-direction.py [--refs] [--count N]`. bots/demo_site, owned by test@adaptify.dev, at the brand step with ready examples and a current `imagesInputsHash`.
- Recipe: `recipes/wizard-image-direction.cjs`, `WID_PHASE=refs|shots|none|cap`.
- Needs: `llm` for the refs phase (two note rewrites). The other phases need no vendor. The example run after a changed note stops at the gate (reference download), which is expected.
- Entry point: the note writes `setupWizard.articlePreview.imagesNoteRequest`; the backend answers with `imagesNoteResult` or `imagesNoteError`.
