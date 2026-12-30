import { useState, useEffect } from "react";
import { api } from "./services/api";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const formatINR = (val) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val || 0);

const card = "rounded-xl border border-slate-200 bg-white p-5 shadow-2xs";

export default function Payroll() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [activeTab, setActiveTab] = useState("payrun");

  const [runData, setRunData] = useState(null);
  const [payslips, setPayslips] = useState([]);
  const [structures, setStructures] = useState([]);
  const [loading, setLoading] = useState(false);
  const [maskFigures, setMaskFigures] = useState(false);
  const [notice, setNotice] = useState("");

  const [selectedSlip, setSelectedSlip] = useState(null);
  const [editingStruct, setEditingStruct] = useState(null);

  const fetchPayRun = async () => {
    setLoading(true);
    try {
      const res = await api(`/payroll/runs?year=${year}&month=${month}`);
      setRunData(res.run || null);
      setPayslips(res.payslips || []);
      setNotice("");
    } catch (err) {
      setNotice("Backend payroll endpoint (/payroll) is not mounted yet. Configure backend/app/api/v1/payroll.py to activate live runs.");
    } finally {
      setLoading(false);
    }
  };

  const fetchStructures = async () => {
    try {
      const res = await api("/payroll/structures");
      setStructures(Array.isArray(res) ? res : []);
    } catch {
      // Handled by pay run notice
    }
  };

  useEffect(() => {
    fetchPayRun();
    fetchStructures();
  }, [year, month]);

  const handleSyncAndGenerate = async () => {
    setLoading(true);
    setNotice("");
    try {
      await api("/payroll/runs/generate", {
        method: "POST",
        body: JSON.stringify({ year, month }),
      });
      await fetchPayRun();
    } catch (err) {
      setNotice(err.message || "Could not generate payroll run.");
    } finally {
      setLoading(false);
    }
  };

  const handleLockRun = async () => {
    if (!runData) return;
    if (!window.confirm(`Finalize and lock ${MONTHS[month - 1]} ${year} payroll? Attendance and LOP records will become immutable.`)) {
      return;
    }
    try {
      await api(`/payroll/runs/${runData.id}/lock`, { method: "POST" });
      await fetchPayRun();
    } catch (err) {
      setNotice(err.message || "Could not lock payroll run.");
    }
  };

  const handleSaveStructure = async (e) => {
    e.preventDefault();
    try {
      await api(`/payroll/structures/${editingStruct.employee_id}`, {
        method: "PUT",
        body: JSON.stringify(editingStruct),
      });
      setEditingStruct(null);
      await fetchStructures();
    } catch (err) {
      setNotice(err.message || "Failed to save salary structure.");
    }
  };

  const displayMoney = (amt) => (maskFigures ? "₹ ••••••" : formatINR(amt));

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Payroll &amp; Statutory Compliance
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Attendance &amp; LOP synchronized · EPF, ESI, West Bengal Professional Tax &amp; TDS
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            {[2025, 2026, 2027].map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>

          <button
            onClick={() => setMaskFigures(!maskFigures)}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {maskFigures ? "Show Figures" : "Mask Figures"}
          </button>

          {(!runData || runData.status === "DRAFT") && (
            <button
              onClick={handleSyncAndGenerate}
              disabled={loading}
              className="accent-bg cursor-pointer rounded-lg px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? "Syncing…" : runData ? "Recalculate Draft" : "Sync & Run Payroll"}
            </button>
          )}

          {runData && runData.status === "DRAFT" && (
            <button
              onClick={handleLockRun}
              className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              Finalize &amp; Lock
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
          {notice}
        </div>
      )}

      {/* 4-Card KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Net Disbursement</p>
          <p className="num mt-2 text-2xl font-bold text-slate-900">{displayMoney(runData?.total_net_pay || 0)}</p>
          <p className="mt-1 text-xs font-medium text-slate-500">Status: {runData?.status || "Pending"}</p>
        </div>

        <div className={card}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Gross Earnings</p>
          <p className="num mt-2 text-2xl font-bold text-slate-900">{displayMoney(runData?.total_gross || 0)}</p>
          <p className="mt-1 text-xs text-slate-500">{runData?.total_employees || 0} employees included</p>
        </div>

        <div className={card}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Employee Deductions</p>
          <p className="num mt-2 text-2xl font-bold text-rose-600">{displayMoney(runData?.total_deductions || 0)}</p>
          <p className="mt-1 text-xs text-slate-500">EPF + ESI + WB PT + TDS</p>
        </div>

        <div className={card}>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Employer Statutory</p>
          <p className="num mt-2 text-2xl font-bold text-slate-900">
            {displayMoney((runData?.total_employer_pf || 0) + (runData?.total_employer_esi || 0))}
          </p>
          <p className="mt-1 text-xs text-slate-500">EPF &amp; ESIC contributions</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        {[
          { id: "payrun", label: `Monthly Pay Register (${payslips.length})` },
          { id: "structures", label: `Salary Structures & KYC (${structures.length})` },
          { id: "compliance", label: "Statutory Compliance" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              activeTab === t.id ? "accent-bg text-white" : "bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Pay Register */}
      {activeTab === "payrun" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          {payslips.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No payroll register generated for {MONTHS[month - 1]} {year}. Configure salary structures and click{" "}
              <strong>Sync &amp; Run Payroll</strong>.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Paid / LOP</th>
                    <th className="px-4 py-3">Gross</th>
                    <th className="px-4 py-3">EPF + ESI</th>
                    <th className="px-4 py-3">PT + TDS</th>
                    <th className="px-4 py-3">Net Pay</th>
                    <th className="px-4 py-3 text-right">Statement</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payslips.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{p.full_name}</div>
                        <div className="num text-[11px] text-slate-500">{p.employee_code}</div>
                      </td>
                      <td className="num px-4 py-3">
                        {p.paid_days}/{p.working_days}d
                        {p.lop_days > 0 && (
                          <span className="ml-1.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700">
                            -{p.lop_days} LOP
                          </span>
                        )}
                      </td>
                      <td className="num px-4 py-3">{displayMoney(p.gross_earnings)}</td>
                      <td className="num px-4 py-3">{displayMoney(p.epf_employee + p.esi_employee)}</td>
                      <td className="num px-4 py-3">{displayMoney(p.professional_tax + p.tds)}</td>
                      <td className="num px-4 py-3 font-bold text-emerald-600">{displayMoney(p.net_pay)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setSelectedSlip(p)}
                          className="cursor-pointer rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Salary Structures */}
      {activeTab === "structures" && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs">
          {structures.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No employee salary structures available yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Basic</th>
                    <th className="px-4 py-3">HRA + Special</th>
                    <th className="px-4 py-3">UAN / PAN</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {structures.map((s) => (
                    <tr key={s.employee_id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-semibold text-slate-900">{s.full_name}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            s.configured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                          }`}
                        >
                          {s.configured ? "Configured" : "Pending"}
                        </span>
                      </td>
                      <td className="num px-4 py-3">{displayMoney(s.basic_monthly)}</td>
                      <td className="num px-4 py-3">{displayMoney(s.hra_monthly + s.special_allowance)}</td>
                      <td className="num px-4 py-3 text-slate-500">{s.uan_number || "—"} / {s.pan_number || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setEditingStruct({ ...s })}
                          className="cursor-pointer rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Configure
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Compliance Tab */}
      {activeTab === "compliance" && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { title: "Bank NEFT Disbursement", desc: "Export net salary transfer sheet with beneficiary account and IFSC." },
            { title: "EPFO Monthly ECR Return", desc: "Export UAN-wise EPF wages, 12% EE/ER shares, and NCP/LOP days." },
            { title: "WB Professional Tax & TDS", desc: "Consolidated monthly statutory tax register for compliance filing." },
          ].map((item) => (
            <div key={item.title} className={card}>
              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
              <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
              <p className="mt-4 text-[11px] font-medium text-slate-400">
                {runData ? "Ready for export" : "Requires active pay run"}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Slide-over Payslip Modal */}
      {selectedSlip && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={() => setSelectedSlip(null)}>
          <div className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">{selectedSlip.full_name}</h3>
                <p className="text-xs text-slate-500">
                  {MONTHS[month - 1]} {year} · Paid {selectedSlip.paid_days}/{selectedSlip.working_days} days
                </p>
              </div>
              <button onClick={() => setSelectedSlip(null)} className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold">
                Close
              </button>
            </div>
            <div className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span>Gross Earnings</span><span className="num font-semibold">{formatINR(selectedSlip.gross_earnings)}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span>EPF (12%)</span><span className="num">{formatINR(selectedSlip.epf_employee)}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span>ESI (0.75%)</span><span className="num">{formatINR(selectedSlip.esi_employee)}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span>Professional Tax</span><span className="num">{formatINR(selectedSlip.professional_tax)}</span></div>
              <div className="flex justify-between py-1.5 border-b border-slate-100"><span>TDS</span><span className="num">{formatINR(selectedSlip.tds)}</span></div>
              <div className="mt-4 flex justify-between rounded-lg bg-slate-100 p-3 text-sm font-bold">
                <span>Net Take-Home</span>
                <span className="num text-emerald-600">{formatINR(selectedSlip.net_pay)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Slide-over Edit Structure Modal */}
      {editingStruct && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40" onClick={() => setEditingStruct(null)}>
          <form onSubmit={handleSaveStructure} className="h-full w-full max-w-md overflow-y-auto bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="mb-4 text-base font-bold text-slate-900">Configure CTC · {editingStruct.full_name}</h3>
            {[
              { key: "ctc_annual", label: "Annual CTC (INR)" },
              { key: "basic_monthly", label: "Monthly Basic (INR)" },
              { key: "hra_monthly", label: "Monthly HRA (INR)" },
              { key: "special_allowance", label: "Special Allowance (INR)" },
              { key: "tds_monthly", label: "Monthly TDS (INR)" },
            ].map((f) => (
              <div key={f.key} className="mb-3">
                <label className="mb-1 block text-xs font-semibold text-slate-700">{f.label}</label>
                <input
                  type="number"
                  value={editingStruct[f.key] || 0}
                  onChange={(e) => setEditingStruct({ ...editingStruct, [f.key]: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </div>
            ))}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setEditingStruct(null)} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="accent-bg rounded-lg px-4 py-1.5 text-xs font-semibold text-white">
                Save Structure
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
