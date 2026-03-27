import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

interface BucketItem {
  id: string;
  content: string;
  timestamp: number;
  url?: string;
  title?: string;
}

const BUCKET_STORAGE_KEY = "react_grab_bucket";

const SidePanel: React.FC = () => {
  const [items, setItems] = useState<BucketItem[]>([]);

  useEffect(() => {
    // Initial load
    chrome.storage.local.get([BUCKET_STORAGE_KEY], (result) => {
      setItems(result[BUCKET_STORAGE_KEY] || []);
    });

    // Listen for changes
    const listener = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes[BUCKET_STORAGE_KEY]) {
        setItems(changes[BUCKET_STORAGE_KEY].newValue || []);
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  const deleteItem = (id: string) => {
    const updatedItems = items.filter((item) => item.id !== id);
    chrome.storage.local.set({ [BUCKET_STORAGE_KEY]: updatedItems });
  };

  const clearBucket = () => {
    chrome.storage.local.set({ [BUCKET_STORAGE_KEY]: [] });
  };

  const copyItem = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const copyAll = () => {
    if (items.length === 0) return;
    
    const combined = items.map((item, index) => {
      return `--- Component ${index + 1} (${item.title || item.url}) ---\n${item.content}`;
    }).join("\n\n");

    const prompt = `I have collected the following React component contexts from my website. Please use them as context for my request:\n\n${combined}`;
    
    navigator.clipboard.writeText(prompt);
    alert("Combined prompt copied to clipboard!");
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", color: "#333" }}>
      <header style={{ 
        padding: "0 0 16px 0", 
        borderBottom: "1px solid #eee",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center"
      }}>
        <h2 style={{ margin: 0, fontSize: "1.2rem" }}>Context Bucket</h2>
        <div style={{ display: "flex", gap: "8px" }}>
          <button 
            onClick={copyAll}
            disabled={items.length === 0}
            style={{
              padding: "6px 12px",
              background: "#FF40E0",
              color: "white",
              border: "none",
              borderRadius: "4px",
              cursor: items.length === 0 ? "default" : "pointer",
              fontSize: "0.85rem",
              fontWeight: "bold",
              opacity: items.length === 0 ? 0.5 : 1
            }}
          >
            Copy All for AI
          </button>
          <button 
            onClick={clearBucket}
            disabled={items.length === 0}
            style={{
              padding: "6px 12px",
              background: "#eee",
              color: "#666",
              border: "none",
              borderRadius: "4px",
              cursor: items.length === 0 ? "default" : "pointer",
              fontSize: "0.85rem",
              opacity: items.length === 0 ? 0.5 : 1
            }}
          >
            Clear
          </button>
        </div>
      </header>

      <main style={{ flex: 1, overflowY: "auto", padding: "16px 0" }}>
        {items.length === 0 ? (
          <div style={{ 
            textAlign: "center", 
            padding: "40px 20px", 
            color: "#999",
            fontSize: "0.9rem"
          }}>
            Your bucket is empty. <br/>
            Right-click an element and select <br/>
            <strong>"Add to Bucket"</strong> to collect context.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {items.map((item) => (
              <div key={item.id} style={{
                background: "white",
                border: "1px solid #e0e0e0",
                borderRadius: "8px",
                padding: "12px",
                boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
              }}>
                <div style={{ 
                  display: "flex", 
                  justifyContent: "space-between", 
                  marginBottom: "8px",
                  fontSize: "0.75rem",
                  color: "#888"
                }}>
                  <span style={{ 
                    maxWidth: "180px", 
                    overflow: "hidden", 
                    textOverflow: "ellipsis", 
                    whiteSpace: "nowrap" 
                  }}>
                    {item.title || "Unknown Page"}
                  </span>
                  <span>{new Date(item.timestamp).toLocaleTimeString()}</span>
                </div>
                <div style={{ 
                  maxHeight: "100px", 
                  overflow: "hidden", 
                  fontSize: "0.8rem",
                  background: "#f5f5f5",
                  padding: "8px",
                  borderRadius: "4px",
                  marginBottom: "8px",
                  whiteSpace: "pre-wrap",
                  fontFamily: "monospace"
                }}>
                  {item.content}
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                  <button 
                    onClick={() => copyItem(item.content)}
                    style={{
                      padding: "4px 8px",
                      background: "transparent",
                      color: "#FF40E0",
                      border: "1px solid #FF40E0",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontSize: "0.75rem"
                    }}
                  >
                    Copy
                  </button>
                  <button 
                    onClick={() => deleteItem(item.id)}
                    style={{
                      padding: "4px 8px",
                      background: "transparent",
                      color: "#ff4d4f",
                      border: "1px solid #ff4d4f",
                      borderRadius: "4px",
                      cursor: "pointer",
                      fontSize: "0.75rem"
                    }}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      
      <footer style={{ 
        padding: "12px 0", 
        fontSize: "0.75rem", 
        color: "#999", 
        borderTop: "1px solid #eee",
        textAlign: "center"
      }}>
        React Grab Extension v0.0.8
      </footer>
    </div>
  );
};

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(<SidePanel />);
}
