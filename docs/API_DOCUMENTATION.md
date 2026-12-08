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
| `GET` | `/purchases?farmerId=&paymentStatus=&startDate=&endDate=&search=` | List tobacco purchases. |
| `GET` | `/purchases/:id` | Get purchase details & linked warehouse batch. |
| `POST` | `/purchases` | Record purchase (`purchaseAmount = qty * rate`, `totalCost = purchaseAmount + transport + truck + other`). Auto-creates Inventory Batch & auto-synced Expense. |
| `PUT` | `/purchases/:id` | Update payment amount / status / notes. |
| `DELETE` | `/purchases/:id` | Remove purchase record. |

---

## 5. Inventory Batches (`/api/inventory`) — Permission: `inventory`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/inventory?status=&warehouseLocation=&search=&inStockOnly=` | List batches. |
| `GET` | `/inventory/summary` | Stock totals & breakdown by processing status. |
| `GET` | `/inventory/:id` | Batch profile with complete audit `batchEvents`, processing records, and sales. |
| `PATCH` | `/inventory/:id/status` | Transition batch to any lifecycle stage (skipping allowed) with audit log. |
| `POST` | `/inventory/:id/adjust` | Adjust batch quantity safely (blocks negative stock) with mandatory audit reason. |

---

## 6. Processing (`/api/processing`) — Permission: `processing`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/processing?batchId=&stage=&startDate=&endDate=` | List processing records. |
| `GET` | `/processing/stages-summary` | Stage-wise cost & quantity aggregates. |
| `GET` | `/processing/:id` | Single processing record. |
| `POST` | `/processing` | Log stage processing; defaults rate from Settings; updates batch stage & logs expense. |

---

## 7. Workers (`/api/workers`) — Permission: `workers`
| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/workers?workerType=&status=&search=` | List workers with recent logs & outstanding advance. |
| `GET` | `/workers/:id` | Worker profile with full work logs, advances, and salary statements. |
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
| `GET` | `/salaries?workerId=&paymentStatus=&startDate=&endDate=` | List weekly salary statements. |
| `GET` | `/salaries/:id` | Single salary statement (for printable payslip). |
| `POST` | `/salaries/preview` | Computes live weekly earnings, advance deduction, net payable, and carry-forward advance. |
| `POST` | `/salaries/generate` | Generates weekly salary (blocks duplicates for same worker & week, updates worker's carry-forward advance, logs expense). |
| `PATCH` | `/salaries/:id/pay` | Settle partial/pending net salary balance. |
| `GET` | `/advances?workerId=&startDate=&endDate=` | List worker advances. |
| `POST` | `/advances` | Disburse new advance & increment worker's `outstandingAdvance`. |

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

