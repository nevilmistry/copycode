// This script runs in ISOLATED world and bridges chrome.runtime messages to MAIN world

chrome.storage.onChanged.addListener((changes) => {
  if (changes.react_grab_enabled) {
    const newEnabled = changes.react_grab_enabled.newValue ?? true;
    window.postMessage(
      { type: "__REACT_GRAB_EXTENSION_TOGGLE__", enabled: newEnabled },
      "*",
    );
  }

  if (changes.react_grab_toolbar_state) {
    const newState = changes.react_grab_toolbar_state.newValue;
    if (newState) {
      window.postMessage(
        { type: "__REACT_GRAB_TOOLBAR_STATE_CHANGE__", state: newState },
        "*",
      );
    }
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "REACT_GRAB_TOGGLE") {
    window.postMessage(
      { type: "__REACT_GRAB_EXTENSION_TOGGLE__", enabled: message.enabled },
      "*",
    );
    sendResponse({ success: true });
  }

  if (message.type === "GET_STATE") {
    sendResponse({ enabled: true });
  }

  return true;
});

window.addEventListener("message", (event) => {
  if (event.data?.type === "__REACT_GRAB_QUERY_STATE__") {
    chrome.storage.local.get(
      ["react_grab_enabled", "react_grab_toolbar_state"],
      (result) => {
        const enabled = result.react_grab_enabled ?? true;
        const toolbarState = result.react_grab_toolbar_state ?? null;

        window.postMessage(
          {
            type: "__REACT_GRAB_STATE_RESPONSE__",
            enabled,
            toolbarState,
          },
          "*",
          );
        },
    );
  }

  if (event.data?.type === "__REACT_GRAB_TOOLBAR_STATE_SAVE__") {
    chrome.storage.local.set({ react_grab_toolbar_state: event.data.state });
  }

  if (event.data?.type === "__REACT_GRAB_ADD_TO_BUCKET__") {
    chrome.runtime.sendMessage({
      type: "ADD_TO_BUCKET",
      content: event.data.content,
    });
  }

  if (event.data?.type === "__REACT_GRAB_COPY_ALL_BUCKET__") {
    chrome.storage.local.get(["react_grab_bucket"], (result) => {
      const items = result.react_grab_bucket || [];
      if (items.length === 0) return;

      const combined = items.map((item: any, index: number) => {
        return `--- Component ${index + 1} (${item.title || item.url}) ---\n${item.content}`;
      }).join("\n\n");

      const prompt = `I have collected the following React component contexts from my website. Please use them as context for my request:\n\n${combined}`;
      
      // We use a temporary textarea to copy to clipboard from the ISOLATED world
      const textarea = document.createElement("textarea");
      textarea.value = prompt;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    });
  }
});
