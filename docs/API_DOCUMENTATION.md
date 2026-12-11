# J&V AGRO INDUSTRIES — REST API Documentation

**Base URL:** `http://localhost:5000/api`  
**Authentication:** Bearer JWT (`Authorization: Bearer <token>`) required on all routes except `/health`, `/auth/login`, `/auth/forgot-password`, and `/auth/logout`.

---

## 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `POST` | `/auth/login` | Public | Authenticate via `identifier` (email or username) + `password` + `rememberMe`. Returns JWT & user profile. |
| `GET`  | `/auth/me` | Authenticated | Returns active user profile & permissions. |
| `POST` | `/auth/change-password` | Authenticated | Updates current user password (`currentPassword`, `newPassword`). |
| `POST` | `/auth/forgot-password` | Public | Submits password recovery request. |
| `POST` | `/auth/logout` | Public | Acknowledges logout. |

---

## 2. Dashboard (`/api/dashboard`)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/dashboard/summary` | Authenticated | Live calculated KPIs (farmers, purchases, inventory, processing, salaries, karuppatti, sales, revenue, expenses, net profit, advances). |
| `GET` | `/dashboard/charts` | Authenticated | 6 dynamic chart series (daily purchases, monthly trends, expense breakdown, inventory by stage). |
| `GET` | `/dashboard/recent` | Authenticated | Recent purchases, sales, active batches, pending salaries, and top outstanding advances. |

---

## 3. Farmers (`/api/farmers`) — Permission: `farmers`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/farmers?search=&village=` | List farmers with aggregated procurement totals & pending balance. |
| `GET` | `/farmers/:id` | Detailed farmer profile with complete purchase history. |
| `POST` | `/farmers` | Register new farmer. |
| `PUT` | `/farmers/:id` | Update farmer details. |
| `DELETE` | `/farmers/:id` | Delete farmer record. |

---

## 4. Tobacco Purchases (`/api/purchases`) — Permission: `purchases`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/purchases?farmerId=&paymentStatus=&startDate=&endDate=&search=&includeArchived=` | List tobacco purchases (`hasProcessingRecords` flag, excludes archived by default). |
| `GET` | `/purchases/:id` | Get purchase details & linked warehouse batch. |
| `POST` | `/purchases` | Record purchase (`purchaseAmount = qty * rate`, `totalCost = purchaseAmount + truck + labour + other`). Auto-creates Inventory Batch & auto-synced Expense. |
| `PUT` | `/purchases/:id` | Update payment amount / status / notes. |
| `POST` | `/purchases/:id/archive` | Safely archive purchase and linked inventory batch while preserving all processing history and financial records. |
| `DELETE` | `/purchases/:id` | Delete purchase and unused batch (returns `409 Conflict` if linked batch has processing or sales records). |

---

## 5. Inventory Batches (`/api/inventory`) — Permission: `inventory`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/inventory?status=&warehouseLocation=&search=&inStockOnly=&includeArchived=` | List batches (`hasProcessingRecords` flag, excludes archived by default). |
| `GET` | `/inventory/summary` | Stock totals & breakdown by processing status. |
| `GET` | `/inventory/:id` | Batch profile with complete audit `batchEvents`, `processingBatchItems`, processing records, and sales (accessible even when archived). |
| `PATCH` | `/inventory/:id/status` | Transition batch to any lifecycle stage (skipping allowed) with audit log. |
| `POST` | `/inventory/:id/adjust` | Adjust batch quantity safely (blocks negative stock) with mandatory audit reason. |
| `POST` | `/inventory/:id/archive` | Safely archive batch while preserving all processing history, inventory movements, and financials. |
| `DELETE` | `/inventory/:id` | Delete unused batch (returns `409 Conflict` if batch has processing or sales records). |

---

## 6. Processing & Processing Batches (`/api/processing`) — Permission: `processing`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/processing/batches?status=&stage=&search=` | List combined Processing Batches (`PB-001`, etc.) with source items & stage logs. |
| `GET` | `/processing/batches/available-sources` | List unallocated source purchase inventory batches (`currentQuantity > 0`). |
| `GET` | `/processing/batches/:id` | Detailed Processing Batch with source farmer traceability & stage progression. |
| `POST` | `/processing/batches` | Atomically combine multiple source batches (full/partial) into a new Processing Batch (`PB-001`) and deduct allocated stock. |
| `POST` | `/processing/batches/:id/stages` | Record a processing stage (`Urikkaradhu`, `Perikkaradhu`, `Pudi Katra`, `Karupatti`, `Ambram`, `Muttai Kattudhal`) on a Processing Batch. |
| `POST` | `/processing/batches/:id/complete` | Complete Processing Batch and create a finished `Ready for Sale` inventory batch. |
| `GET` | `/processing?batchId=&processingBatchId=&stage=&startDate=&endDate=` | List all processing stage records. |
| `GET` | `/processing/stages-summary` | Stage-wise cost & quantity aggregates. |

---

## 7. Workers (`/api/workers`) — Permission: `workers`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/workers?workerType=&status=&search=` | List workers with recent logs & outstanding advance. |
| `GET` | `/workers/salary-summary?datePreset=&startDate=&endDate=` | Date-filtered workforce headcount, outstanding advance, and Male (piece-rate) / Female (daily-wage) earned, paid, and pending salary totals from saved work logs. |
| `GET` | `/workers/:id?datePreset=&startDate=&endDate=` | Isolated worker profile with date-filtered work logs, summary metrics (`totalWorkDays`, `totalUnits`, `earned`, `paid`, `pending`), advance history, and salary statements. |
| `POST` | `/workers` | Enroll male (pudi rate) or female (daily wage) worker. |
| `PUT` | `/workers/:id` | Update worker details & configurable wage rate. |
| `DELETE` | `/workers/:id` | Delete worker. |
| `POST` | `/workers/:id/work-log` | Log daily attendance or pudi production units. |

### 7b. Dynamic Processing Work Types (`/api/work-types`) — Permission: `workers` / Admin
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| `GET` | `/work-types?activeOnly=true` | `workers` | List all default & custom work types with usage counts. |
| `GET` | `/work-types/:id` | `workers` | Get single work type details. |
| `POST` | `/work-types` | `workers` | Create a new custom processing work type (`name`, `description?`, `defaultRate?`, `rateCalculationType`). |
| `PUT` | `/work-types/:id` | Admin | Edit a custom work type (default types are protected; existing work logs retain original type name). |
| `PATCH` | `/work-types/:id/status` | Admin | Activate or deactivate a custom work type (`{ isActive: boolean }`). |
| `DELETE` | `/work-types/:id` | Admin | Delete an unused custom work type (blocked if used in existing work logs). |

---

## 8. Weekly Salaries (`/api/salaries`) & Advances (`/api/advances`) — Permission: `salaries`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/salaries?workerId=&paymentStatus=&startDate=&endDate=` | List weekly salary statements enriched with non-destructive overlap flags & locked work logs. |
| `GET` | `/salaries/periods` | Configured weekly payroll start day, consecutive 7-day non-overlapping periods, and historical overlap audit report. |
| `GET` | `/salaries/audit` | Detailed audit report flagging any overlapping historical salary slips & suspected duplicate work logs. |
| `GET` | `/salaries/sheet?weekStartDate=&weekEndDate=` | Per-worker weekly payroll list returning `READY` / `SETTLED` / `ALL_LOGS_SETTLED` based on actual unsettled work logs. |
| `GET` | `/salaries/worker-detail?workerId=&weekStartDate=&weekEndDate=` | Complete worker salary detail view: daily work breakdown, week earnings, advance summary, settlement eligibility, and historical salary & advance rows. |
| `GET` | `/salaries/history?workerId=&datePreset=&startDate=&endDate=` | Unified worker Payment History combining Salary payouts (`paymentMethod`, `amountPaid`) and Advance payments (`THIS_WEEK`, `THIS_MONTH`, `CUSTOM`, `ALL`). |
| `GET` | `/salaries/:id` | Single salary statement / receipt (including `paymentMethod`, locked work logs & overlap warning if flagged). |
| `POST` | `/salaries/preview` | Returns worker advance breakdown, optional work-log reference, net payable preview for manual `customGross` & `customAdvanceRecovery`, and overlap diagnostics. |
| `POST` | `/salaries/generate` | Generates weekly salary from manually entered `grossSalary` & `advanceRecovery` (`paymentMethod`, validates aligned Mon–Sun week, `0 <= advanceRecovery <= min(grossSalary, totalAdvance)`, blocks overlapping/duplicate payouts, locks any matching work logs & updates FIFO advance ledger). |
| `PATCH` | `/salaries/:id/pay` | Settle partial/pending net salary balance. |
| `GET` | `/advances?workerId=&startDate=&endDate=` | List worker advances. |
| `GET` | `/advances/worker/:workerId` | Full worker advance ledger (summary stats, issued advances, salary recoveries, and chronological running balance). |
| `POST` | `/advances` | Disburse new advance (Cash / Bank Transfer / UPI) on any date & increment worker's `outstandingAdvance`. |

---

## 9. Karuppatti (`/api/karuppatti`) — Permission: `karuppatti`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/karuppatti?supplierName=&paymentStatus=` | List Karuppatti purchases. |
| `POST` | `/karuppatti` | Record Karuppatti purchase (`totalAmount = numberOfMuttai * ratePerMuttai`). |
| `PUT` | `/karuppatti/:id` | Update payment status or details. |
| `DELETE` | `/karuppatti/:id` | Delete record. |

---

## 10. Sales (`/api/sales`) — Permission: `sales`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/sales?batchId=&customerName=&paymentStatus=` | List tobacco sales invoices. |
| `GET` | `/sales/:id` | Invoice details for printing. |
| `POST` | `/sales` | Atomic sale creation: validates `quantitySold <= batch.currentQuantity`, deducts batch stock, sets batch `Sold` when 0. |
| `DELETE` | `/sales/:id` | Cancels sale and safely restores deducted stock to batch. |

---

## 11. Expenses (`/api/expenses`) — Permission: `expenses`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/expenses?category=&includeAuto=&search=` | List expenses (supports filtering auto-synced vs direct). |
| `GET` | `/expenses/category-breakdown` | Totals grouped by expense category. |
| `POST` | `/expenses` | Add direct operating expense. |
| `DELETE` | `/expenses/:id` | Delete direct expense. |

---

## 12. Reports (`/api/reports`) — Permission: `reports`
Supports query parameters `datePreset` (`TODAY`, `YESTERDAY`, `THIS_WEEK`, `THIS_MONTH`, `LAST_MONTH`, `CUSTOM`) + `startDate` & `endDate`.
- `GET /reports/profit-and-loss`
- `GET /reports/inventory`
- `GET /reports/purchases`
- `GET /reports/sales`
- `GET /reports/salaries`
- `GET /reports/processing`
- `GET /reports/karuppatti`

---

## 13. Users (`/api/users`) & Settings (`/api/settings`)
- `/api/users` (`GET`, `POST`, `PUT /:id`, `DELETE /:id`) — **Admin Only (`requireAdmin`)**
- `/api/settings` (`GET` Authenticated, `PUT` **Admin Only**)

