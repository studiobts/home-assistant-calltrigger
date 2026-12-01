// Fixes for defects of the Home Assistant frontend that show in this panel.
// Each one is specific: remove it once Home Assistant fixes the defect.

import { css, type CSSResultOrNative } from "lit";

type StyledElement = CustomElementConstructor & { elementStyles: CSSResultOrNative[] };

/**
 * ha-automation-trigger-editor (frontend 20260729.5 and later) adds the class
 * `card` outside the automation sidebar but does not load the rule that pads
 * it, unlike the condition and action editors (editorStyles in
 * panels/config/automation/styles.ts). Inline, as in this panel, the trigger
 * content touches the edges of its card.
 */
const padInlineTriggerEditor = async (): Promise<void> => {
  const editor = (await customElements.whenDefined("ha-automation-trigger-editor")) as StyledElement;
  // Lit applies `elementStyles` to every element created from now on.
  editor.elementStyles.push(
    css`
      .card-content.card {
        padding: 16px;
      }
    `,
  );
};

export const applyHomeAssistantFixes = (): void => {
  void padInlineTriggerEditor();
};
