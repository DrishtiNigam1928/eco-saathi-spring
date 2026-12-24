import { Check, Clock, CheckCircle2, XCircle, AlertTriangle } from "lucide-react";

const STAGE_ORDER = ["pending", "accepted", "in-progress", "resolved"];

function isStageCompleted(currentStatus, stage) {
  const cur = String(currentStatus || "pending").toLowerCase();
  if (cur === "rejected") return stage === "rejected";
  const curIdx = STAGE_ORDER.indexOf(cur);
  const stageIdx = STAGE_ORDER.indexOf(stage);
  return curIdx >= stageIdx && stageIdx > 0;
}

export default function WorkflowStageActions({
  currentStatus,
  actionLoading = false,
  warningMessage = "",
  onSelectStage
}) {
  const cur = String(currentStatus || "pending").toLowerCase();
  const acceptedDone = isStageCompleted(cur, "accepted");
  const inProgressDone = isStageCompleted(cur, "in-progress");
  const resolvedDone = isStageCompleted(cur, "resolved");
  const rejectedDone = cur === "rejected";

  const steps = [
    { key: "accepted", label: "1. Accept Task", done: acceptedDone, activeNext: cur === "pending" },
    { key: "in-progress", label: "2. Mark In-Progress", done: inProgressDone, activeNext: cur === "accepted" },
    { key: "resolved", label: "3. Resolve & Close", done: resolvedDone, activeNext: cur === "in-progress" }
  ];

  return (
    <div className="space-y-3">
      {/* VISUAL WORKFLOW STEPPER WITH TICK MARKS */}
      <div className="bg-gray-50 border border-gray-200 p-3">
        <div className="text-[11px] font-bold text-gray-600 uppercase tracking-wider mb-2">
          Required Workflow Sequence
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {steps.map((step) => (
            <div
              key={step.key}
              className={`px-2.5 py-1.5 border text-xs font-semibold flex items-center justify-between ${
                step.done
                  ? "bg-green-100 border-green-400 text-green-900"
                  : step.activeNext
                    ? "bg-white border-green-600 text-green-800"
                    : "bg-white border-gray-200 text-gray-400"
              }`}
            >
              <span>{step.label}</span>
              {step.done ? (
                <span className="inline-flex items-center justify-center w-4 h-4 bg-green-700 text-white text-[10px] font-bold">
                  ✓
                </span>
              ) : step.activeNext ? (
                <span className="text-[10px] font-bold uppercase text-green-700">Next</span>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {warningMessage && (
        <div role="alert" className="p-3 bg-amber-50 border-2 border-amber-500 text-amber-900 text-xs flex items-start gap-2 font-medium">
          <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
          <span>{warningMessage}</span>
        </div>
      )}

      {/* ACTION BUTTONS WITH COMPLETION TICK MARKS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
        <button
          type="button"
          disabled={actionLoading}
          onClick={() => onSelectStage("accepted")}
          className={`sa-btn text-xs py-2.5 justify-center font-semibold !text-white ${
            acceptedDone
              ? "!bg-indigo-800 opacity-85"
              : "!bg-indigo-600 hover:!bg-indigo-700"
          }`}
        >
          <Check size={14} />
          <span>Accept Task{acceptedDone ? " ✓" : ""}</span>
        </button>

        <button
          type="button"
          disabled={actionLoading}
          onClick={() => onSelectStage("in-progress")}
          className={`sa-btn text-xs py-2.5 justify-center font-semibold !text-white ${
            inProgressDone
              ? "!bg-amber-700 opacity-85"
              : "!bg-amber-600 hover:!bg-amber-700"
          }`}
        >
          {inProgressDone ? <Check size={14} /> : <Clock size={14} />}
          <span>Mark In-Progress{inProgressDone ? " ✓" : ""}</span>
        </button>

        <button
          type="button"
          disabled={actionLoading}
          onClick={() => onSelectStage("resolved")}
          className={`sa-btn text-xs py-2.5 justify-center font-semibold !text-white ${
            resolvedDone
              ? "!bg-green-800 opacity-85"
              : "!bg-green-700 hover:!bg-green-800"
          }`}
        >
          <CheckCircle2 size={14} />
          <span>{actionLoading ? "Verifying..." : `Resolve & Close${resolvedDone ? " ✓" : ""}`}</span>
        </button>

        <button
          type="button"
          disabled={actionLoading}
          onClick={() => onSelectStage("rejected")}
          className={`sa-btn text-xs py-2.5 justify-center font-semibold !text-white ${
            rejectedDone
              ? "!bg-red-800 opacity-85"
              : "!bg-red-600 hover:!bg-red-700"
          }`}
        >
          <XCircle size={14} />
          <span>Reject{rejectedDone ? " ✓" : ""}</span>
        </button>
      </div>
    </div>
  );
}
