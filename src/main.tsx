import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import App from "./App";
import "./index.css";

const clienteConsultas = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 15000 } },
});

const raiz = document.getElementById("root");
if (!raiz) throw new Error("Elemento raiz não encontrado.");

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={clienteConsultas}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
