import { createRoot } from "react-dom/client";
import { Web30 } from "../app/web30";
import { localRequest } from "./store";

createRoot(document.getElementById("root")!).render(<Web30 request={localRequest} />);
