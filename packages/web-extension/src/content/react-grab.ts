import { openPlugin } from "react-grab";
import { init } from "react-grab/core";
import type { Options, Plugin, ReactGrabAPI } from "react-grab";
import TurndownService from "turndown";
import {
  LOCALHOST_INIT_DELAY_MS,
  STATE_QUERY_TIMEOUT_MS,
} from "../constants.js";
import { formatAiContext } from "../utils/format-ai-context.js";

declare global {
  interface Window {
    __REACT_GRAB__?: ReactGrabAPI;
  }
}

const isLocalhost =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.hostname.endsWith(".localhost");

const turndownService = new TurndownService();

interface ToolbarState {
  edge: "top" | "bottom" | "left" | "right";
  ratio: number;
  collapsed: boolean;
  enabled: boolean;
}

let extensionApi: ReactGrabAPI | null = null;
let lastToolbarState: ToolbarState | null = null;
let isApplyingExternalState = false;
let stateChangeUnsubscribe: (() => void) | null = null;

const openInEditorPlugin: Plugin = {
  ...openPlugin,
  actions:
    openPlugin.actions?.map((action) => {
      if (action.id !== "open") {
        return action;
      }

      return {
        ...action,
        label: "Open in editor",
      };
    }) ?? [],
};

const bucketPlugin: Plugin = {
  name: "Bucket",
  actions: [
    {
      id: "add-to-bucket",
      label: "Add to Bucket",
      onAction: async (context) => {
        const api = getActiveApi();
        if (!api) return;

        const content = await api.getContent(context.elements);
        window.postMessage(
          { type: "__REACT_GRAB_ADD_TO_BUCKET__", content },
          "*",
        );
        context.performWithFeedback(async () => true);
        context.hideContextMenu();
      },
    },
    {
      id: "copy-all-bucket",
      label: "Copy All Bucket",
      onAction: async (context) => {
        window.postMessage({ type: "__REACT_GRAB_COPY_ALL_BUCKET__" }, "*");
        context.performWithFeedback(async () => true);
        context.hideContextMenu();
      },
    },
  ],
};

const handleToolbarStateFromApi = (toolbarState: ToolbarState | null): void => {
  if (isApplyingExternalState) return;
  if (!toolbarState) return;
  if (
    lastToolbarState &&
    lastToolbarState.edge === toolbarState.edge &&
    lastToolbarState.ratio === toolbarState.ratio &&
    lastToolbarState.collapsed === toolbarState.collapsed &&
    lastToolbarState.enabled === toolbarState.enabled
  ) {
    return;
  }
  lastToolbarState = toolbarState;
  window.postMessage(
    { type: "__REACT_GRAB_TOOLBAR_STATE_SAVE__", state: toolbarState },
    "*",
  );
};

const subscribeToStateChanges = (api: ReactGrabAPI): void => {
  if (stateChangeUnsubscribe) {
    stateChangeUnsubscribe();
  }
  stateChangeUnsubscribe = api.onToolbarStateChange((state) => {
    handleToolbarStateFromApi(state);
  });
};

const registerExtensionPlugins = (api: ReactGrabAPI): void => {
  api.registerPlugin(openInEditorPlugin);
  api.registerPlugin(bucketPlugin);
};

const createExtensionApi = (): ReactGrabAPI => {
  const options: Options = {
    enabled: true,
    getContent: async (elements) => {
      const api = getActiveApi();
      const contents = await Promise.all(
        elements.map(async (element) => {
          const html = element.outerHTML;
          const markdown = turndownService.turndown(html);
          
          if (api) {
            let componentName: string | null = null;
            let filePath: string | null = null;
            let lineNumber: number | null = null;

            let sourceInfo = await api.getSource(element);
            
            // Try parent elements if sourceInfo is not found for the current element
            let currentParent = element.parentElement;
            while (!sourceInfo && currentParent) {
              sourceInfo = await api.getSource(currentParent);
              currentParent = currentParent.parentElement;
            }

            if (sourceInfo) {
              componentName = sourceInfo.componentName;
              filePath = sourceInfo.filePath;
              lineNumber = sourceInfo.lineNumber;
            }

            if (!componentName) {
              componentName = api.getDisplayName(element);
            }

            // Get the React stack context (JSX-like structure)
            const stackContext = await api.getStackContext(element);
            return formatAiContext({
              componentName,
              filePath,
              html,
              lineNumber,
              markdown,
              pageTitle: document.title,
              pageUrl: window.location.href,
              stackContext,
            });
          }
          
          return markdown;
        })
      );
      return contents.join("\n\n---\n\n");
    },
  };

  const api = init(options);
  extensionApi = api;
  window.__REACT_GRAB__ = api;
  subscribeToStateChanges(api);
  registerExtensionPlugins(api);

  return api;
};

const getActiveApi = (): ReactGrabAPI | null => {
  return extensionApi ?? window.__REACT_GRAB__ ?? null;
};

const initializeReactGrab = (): Promise<ReactGrabAPI | null> => {
  const activeApi = getActiveApi();
  if (activeApi) {
    extensionApi = activeApi;
    return Promise.resolve(activeApi);
  }

  if (isLocalhost) {
    return new Promise((resolve) => {
      setTimeout(() => {
        const delayedApi = getActiveApi();
        if (delayedApi) {
          extensionApi = delayedApi;
          resolve(delayedApi);
          return;
        }
        resolve(createExtensionApi());
      }, LOCALHOST_INIT_DELAY_MS);
    });
  }

  const createdApi = createExtensionApi();
  return Promise.resolve(createdApi);
};

window.addEventListener("react-grab:init", (event) => {
  if (!(event instanceof CustomEvent)) return;
  const pageApi = event.detail;
  if (!pageApi) return;
  if (extensionApi && extensionApi !== pageApi) {
    extensionApi.dispose();
  }
  extensionApi = pageApi;
  window.__REACT_GRAB__ = pageApi;
  subscribeToStateChanges(pageApi);
  registerExtensionPlugins(pageApi);
});

const handleToggle = async (enabled: boolean): Promise<void> => {
  await initializeReactGrab();

  const api = getActiveApi();
  if (api) {
    api.setEnabled(enabled);
  }
};

const handleToolbarStateChange = async (state: ToolbarState): Promise<void> => {
  if (isApplyingExternalState) return;

  await initializeReactGrab();
  const api = getActiveApi();
  if (api) {
    isApplyingExternalState = true;
    api.setToolbarState(state);
    isApplyingExternalState = false;
  }
};

window.addEventListener("message", (event: MessageEvent) => {
  if (event.data?.type === "__REACT_GRAB_EXTENSION_TOGGLE__") {
    void handleToggle(event.data.enabled);
  }

  if (event.data?.type === "__REACT_GRAB_TOOLBAR_STATE_CHANGE__") {
    void handleToolbarStateChange(event.data.state);
  }
});

interface InitialState {
  enabled: boolean;
  toolbarState: ToolbarState | null;
}

const queryInitialState = (): Promise<InitialState> => {
  return new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve({ enabled: true, toolbarState: null });
    }, STATE_QUERY_TIMEOUT_MS);

    const handler = (event: MessageEvent) => {
      if (event.data?.type === "__REACT_GRAB_STATE_RESPONSE__") {
        clearTimeout(timeout);
        window.removeEventListener("message", handler);
        resolve({
          enabled: event.data.enabled ?? true,
          toolbarState: event.data.toolbarState ?? null,
        });
      }
    };

    window.addEventListener("message", handler);
    window.postMessage({ type: "__REACT_GRAB_QUERY_STATE__" }, "*");
  });
};

const startup = async (): Promise<void> => {
  const initialState = await queryInitialState();
  const api = await initializeReactGrab();

  if (api) {
    if (initialState.toolbarState) {
      isApplyingExternalState = true;
      api.setToolbarState(initialState.toolbarState);
      isApplyingExternalState = false;
    } else if (!initialState.enabled) {
      api.setEnabled(false);
    }
  }
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    void startup();
  });
} else {
  void startup();
}
