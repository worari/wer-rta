"use client";

import React, { useState, useEffect } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/presentation/components/ui/card";
import { Button } from "@/presentation/components/ui/button";
import { Badge } from "@/presentation/components/ui/badge";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";
import { Switch } from "@/presentation/components/ui/switch";
import { TableSkeleton } from "@/presentation/components/ui/skeleton";
import { CopyButton } from "@/presentation/components/ui/copy-button";
import { HoldToConfirmButton } from "@/presentation/components/ui/hold-to-confirm";
import { PasswordStrengthMeter, evaluatePasswordStrength } from "@/presentation/components/ui/password-strength-meter";
import { ValidatedField } from "@/presentation/components/ui/validated-field";
import { PullToRefresh } from "@/presentation/components/ui/pull-to-refresh";
import { SwipeActionItem } from "@/presentation/components/ui/swipe-action-item";
import { executeWithUndo } from "@/presentation/lib/undo-toast";
import { toast } from "sonner";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/presentation/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/presentation/components/ui/dialog";
import {
  UserCog,
  Search,
  Plus,
  Shield,
  CheckCircle2,
  Lock,
  Mail,
  Building,
  KeyRound,
  ShieldAlert,
  Users,
  Trash2,
} from "lucide-react";
import { Role } from "@/core/domain/value-objects/enums";
import { RoleDescriptions } from "@/core/domain/security/rbac";

export function UserManagementTable() {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "ACTIVE">("ALL");
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<Role>(Role.COMMANDER);
  const [newDepartment, setNewDepartment] = useState("กรมกำลังพลทหารบก (กพ.ทบ.)");
  const [newPassword, setNewPassword] = useState("Rta@2569!");
  const [creatingUser, setCreatingUser] = useState(false);

  const isNewEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail.trim());

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/users");
      const json = await res.json();
      if (json.success) setUsers(json.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleUserStatus = (user: any, newStatus: boolean) => {
    const actionText = newStatus ? "อนุมัติสิทธิ์เข้าใช้งาน" : "ระงับสิทธิ์การใช้งาน";
    const previousStatus = Boolean(user.isActive);

    executeWithUndo({
      message: `${actionText} "${user.name}" เรียบร้อยแล้ว`,
      description: user.email,
      onOptimistic: () => {
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, isActive: newStatus } : u))
        );
      },
      onUndo: () => {
        setUsers((prev) =>
          prev.map((u) => (u.id === user.id ? { ...u, isActive: previousStatus } : u))
        );
      },
      onCommit: async () => {
        setActionLoadingId(user.id);
        try {
          const res = await fetch(`/api/users/${user.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isActive: newStatus }),
          });
          const json = await res.json();
          if (!res.ok || !json.success) {
            throw new Error(json.error || `เกิดข้อผิดพลาดในการ ${actionText}`);
          }
        } finally {
          setActionLoadingId(null);
        }
      },
      errorMessage: `ไม่สามารถ ${actionText} ได้ ระบบคืนสถานะเดิมแล้ว`,
    });
  };

  const handleDeleteUser = (user: any) => {
    const snapshot = [...users];

    executeWithUndo({
      message: `ลบบัญชีผู้ใช้งาน "${user.name}" แล้ว`,
      description: `${user.email} — กดย้อนกลับได้ภายใน 5 วินาที`,
      durationMs: 5000,
      onOptimistic: () => {
        setUsers((prev) => prev.filter((u) => u.id !== user.id));
      },
      onUndo: () => {
        setUsers(snapshot);
      },
      onCommit: async () => {
        setActionLoadingId(user.id);
        try {
          const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" });
          const json = await res.json();
          if (!res.ok || !json.success) {
            throw new Error(json.error || "เกิดข้อผิดพลาดในการลบผู้ใช้งาน");
          }
        } finally {
          setActionLoadingId(null);
        }
      },
      errorMessage: "ไม่สามารถลบผู้ใช้งานได้ ระบบกู้คืนรายการกลับมาแล้ว",
    });
  };

  const handleCreateUser = async () => {
    if (!newName.trim() || !isNewEmailValid) {
      toast.error("กรุณากรอกชื่อ-สกุล และอีเมลให้ถูกต้อง");
      return;
    }

    try {
      setCreatingUser(true);
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          role: newRole,
          department: newDepartment,
          password: newPassword,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success(`เพิ่มผู้ใช้งาน "${newName}" เรียบร้อยแล้ว`);
        setIsAddModalOpen(false);
        setNewName("");
        setNewEmail("");
        fetchUsers();
      } else {
        toast.error(json.error || "เกิดข้อผิดพลาดในการสร้างผู้ใช้งาน");
      }
    } catch (err) {
      console.error(err);
      toast.error("เกิดข้อผิดพลาดในการเชื่อมต่อระบบ");
    } finally {
      setCreatingUser(false);
    }
  };

  const getRoleBadge = (role: Role) => {
    const info = RoleDescriptions[role] || RoleDescriptions[Role.READONLY];
    return (
      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${info.badgeColor}`}>
        {info.thaiTitle} ({role})
      </span>
    );
  };

  const filtered = users.filter((u) => {
    const matchSearch =
      search === "" ||
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      (u.department && u.department.toLowerCase().includes(search.toLowerCase()));

    const matchRole = roleFilter === "ALL" || u.role === roleFilter;

    const matchStatus =
      statusFilter === "ALL" ||
      (statusFilter === "PENDING" && !u.isActive) ||
      (statusFilter === "ACTIVE" && u.isActive);

    return matchSearch && matchRole && matchStatus;
  });

  const pendingCount = users.filter((u) => !u.isActive).length;

  return (
    <PullToRefresh onRefresh={fetchUsers}>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <UserCog className="h-6 w-6 text-emerald-600" />
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
              การจัดการผู้ใช้งานระบบและการอนุมัติสิทธิ์ (User Management & Approval)
            </h1>
            <Badge variant="army" bumpKey={users.length} className="text-xs font-bold">
              ทั้งหมด {users.length} บัญชี
            </Badge>
            {pendingCount > 0 && (
              <Badge variant="warning" bumpKey={pendingCount} className="text-xs font-bold">
                รออนุมัติ {pendingCount}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            พิจารณาอนุมัติบัญชีผู้ลงทะเบียนใหม่ และกำหนดระดับสิทธิ์การเข้าถึงข้อมูลกำลังพลสายสนาม กองทัพบก
          </p>
        </div>

        <Button
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5 shadow-sm"
          onClick={() => setIsAddModalOpen(true)}
        >
          <Plus className="h-4 w-4" />
          เพิ่มผู้ใช้งานใหม่
        </Button>
      </div>

      {/* Pending Approval Banner */}
      {pendingCount > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-200">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-400">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-amber-300">
                มีผู้ลงทะเบียนใหม่รอการอนุมัติเข้าใช้งาน {pendingCount} บัญชี
              </p>
              <p className="text-xs text-slate-300">
                ผู้ลงทะเบียนใหม่จะไม่สามารถเข้าใช้งานระบบจนกว่าผู้ดูแลระบบจะกดอนุมัติสิทธิ์
              </p>
            </div>
          </div>
          <Button
            size="sm"
            onClick={() => setStatusFilter(statusFilter === "PENDING" ? "ALL" : "PENDING")}
            className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs gap-1.5 self-start sm:self-auto"
          >
            {statusFilter === "PENDING" ? "แสดงทั้งหมด" : "ดูเฉพาะรออนุมัติ"}
          </Button>
        </div>
      )}

      {/* 6 Roles Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {Object.entries(RoleDescriptions).map(([roleKey, r]) => {
          const count = users.filter((u) => u.role === roleKey).length;
          return (
            <div
              key={roleKey}
              onClick={() => setRoleFilter(roleFilter === roleKey ? "ALL" : roleKey)}
              className={`p-3 rounded-2xl border transition-all cursor-pointer space-y-1 ${roleFilter === roleKey
                  ? "border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40 shadow-xs ring-1 ring-emerald-600"
                  : "border-slate-200 dark:border-slate-800 bg-card hover:border-slate-300"
                }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold font-mono text-muted-foreground">{roleKey}</span>
                <span className="text-sm font-black text-slate-900 dark:text-slate-100">{count}</span>
              </div>
              <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 line-clamp-1">
                {r.thaiTitle}
              </p>
            </div>
          );
        })}
      </div>

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-card shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="relative max-w-md w-full">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="ค้นหาชื่อ, อีเมล, หรือหน่วยงาน..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground whitespace-nowrap">สถานะ:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="ALL">ทุกสถานะ ({users.length})</option>
              <option value="PENDING">รออนุมัติ ({pendingCount})</option>
              <option value="ACTIVE">อนุมัติแล้ว ({users.length - pendingCount})</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground whitespace-nowrap">สิทธิ์:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-xs"
            >
              <option value="ALL">ทุกระดับสิทธิ์</option>
              <option value={Role.SUPERADMIN}>SUPERADMIN</option>
              <option value={Role.ADMIN}>ADMIN</option>
              <option value={Role.STAFF}>STAFF</option>
              <option value={Role.COMMANDER}>COMMANDER</option>
              <option value={Role.AUDITOR}>AUDITOR</option>
              <option value={Role.READONLY}>READONLY</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Swipeable Card List */}
      <div className="md:hidden space-y-2.5">
        {loading ? (
          <Card className="overflow-hidden"><TableSkeleton rows={4} columns={3} /></Card>
        ) : filtered.length === 0 ? (
          <Card className="p-8 text-center text-xs text-muted-foreground">
            ไม่พบข้อมูลผู้ใช้งานที่ตรงกับเงื่อนไขการค้นหา
          </Card>
        ) : (
          filtered.map((u) => (
            <SwipeActionItem
              key={`mob-${u.id}`}
              className="border border-slate-200 shadow-xs"
              leftActions={[
                {
                  id: "toggle-status",
                  label: u.isActive ? "ระงับสิทธิ์" : "อนุมัติ",
                  icon: <CheckCircle2 className="h-4 w-4" />,
                  tone: u.isActive ? "warning" : "success",
                  onClick: () => handleToggleUserStatus(u, !u.isActive),
                },
              ]}
              rightActions={[
                {
                  id: "delete-user",
                  label: "ลบบัญชี",
                  icon: <Trash2 className="h-4 w-4" />,
                  tone: "destructive",
                  onClick: () => handleDeleteUser(u),
                },
              ]}
            >
              <div className="p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 truncate">{u.name}</span>
                    {getRoleBadge(u.role)}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
                    <span className="truncate">{u.email}</span>
                    <CopyButton value={u.email} label="อีเมล" size="xs" />
                  </div>
                  <p className="text-[10px] text-slate-400">ปัดขวาเพื่ออนุมัติ/ระงับ • ปัดซ้ายเพื่อลบ</p>
                </div>
                <Switch
                  size="sm"
                  checked={Boolean(u.isActive)}
                  onCheckedChange={(checked) => handleToggleUserStatus(u, checked)}
                  aria-label={`สลับสถานะของ ${u.name}`}
                />
              </div>
            </SwipeActionItem>
          ))
        )}
      </div>

      {/* Users Table (Desktop) */}
      <Card className="hidden md:block border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-slate-50 dark:bg-slate-900/60">
              <TableRow>
                <TableHead className="text-xs font-bold w-12">ลำดับ</TableHead>
                <TableHead className="text-xs font-bold">ชื่อ - สกุล</TableHead>
                <TableHead className="text-xs font-bold">อีเมล / บัญชี</TableHead>
                <TableHead className="text-xs font-bold">ระดับสิทธิ์ (RBAC Role)</TableHead>
                <TableHead className="text-xs font-bold">สังกัด / หน่วยงาน</TableHead>
                <TableHead className="text-xs font-bold text-center">สถานะการใช้งาน</TableHead>
                <TableHead className="text-xs font-bold text-center w-44">การอนุมัติ / จัดการ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="p-0">
                    <TableSkeleton rows={5} columns={7} />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-xs text-muted-foreground">
                    ไม่พบข้อมูลผู้ใช้งานที่ตรงกับเงื่อนไขการค้นหา
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((u, idx) => (
                  <TableRow key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <TableCell className="text-xs font-mono text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {u.name}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      <div className="inline-flex items-center gap-1">
                        <span>{u.email}</span>
                        <CopyButton value={u.email} label="อีเมล" size="xs" />
                      </div>
                    </TableCell>
                    <TableCell>
                      {getRoleBadge(u.role)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {u.department || "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-2">
                        <Switch
                          size="sm"
                          checked={Boolean(u.isActive)}
                          onCheckedChange={(checked) => handleToggleUserStatus(u, checked)}
                          aria-label={`สลับสถานะของ ${u.name}`}
                        />
                        {u.isActive ? (
                          <Badge variant="success" bumpKey={`${u.id}-active`} className="text-[10px]">
                            อนุมัติแล้ว
                          </Badge>
                        ) : (
                          <Badge variant="warning" bumpKey={`${u.id}-pending`} className="text-[10px] font-bold">
                            รออนุมัติ
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <HoldToConfirmButton
                          onConfirm={() => handleDeleteUser(u)}
                          holdDurationMs={1000}
                          holdingLabel="กดค้าง..."
                          confirmedLabel="ลบแล้ว"
                          variant="outline-destructive"
                          size="xs"
                          loading={actionLoadingId === u.id}
                          title="กดค้างเพื่อลบบัญชีผู้ใช้งาน"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>กดค้างลบ</span>
                        </HoldToConfirmButton>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Add User Modal */}
      <Dialog open={isAddModalOpen} onOpenChange={setIsAddModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2">
              <UserCog className="h-5 w-5 text-emerald-600" />
              เพิ่มผู้ใช้งานและกำหนดระดับสิทธิ์ (New RBAC User)
            </DialogTitle>
            <DialogDescription className="text-xs">
              กรอกข้อมูลเพื่อสร้างบัญชีผู้ใช้งานใหม่และกำหนดระดับสิทธิ์ตามบทบาทหน้าที่
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <ValidatedField
              label="ชื่อ - สกุล"
              required
              state={newName.trim().length >= 3 ? "valid" : "idle"}
              successMessage="ครบถ้วน"
            >
              <Input
                placeholder="เช่น พันตรี วราดร พิทักษ์ไทย"
                value={newName}
                validationState={newName.trim().length >= 3 ? "valid" : "idle"}
                onChange={(e) => setNewName(e.target.value)}
                className="text-xs"
              />
            </ValidatedField>

            <ValidatedField
              label="อีเมลราชการ (@mod.go.th)"
              required
              state={
                !newEmail
                  ? "idle"
                  : isNewEmailValid
                  ? "valid"
                  : "error"
              }
              error={newEmail && !isNewEmailValid ? "รูปแบบอีเมลไม่ถูกต้อง" : null}
              successMessage="รูปแบบถูกต้อง"
            >
              <Input
                type="email"
                placeholder="officer@mod.go.th"
                value={newEmail}
                validationState={!newEmail ? "idle" : isNewEmailValid ? "valid" : "error"}
                onChange={(e) => setNewEmail(e.target.value)}
                className="text-xs font-mono"
              />
            </ValidatedField>

            <div className="space-y-1">
              <Label className="text-xs font-bold">ระดับสิทธิ์ (RBAC Role)</Label>
              <select
                value={newRole}
                onChange={(e: any) => setNewRole(e.target.value)}
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value={Role.SUPERADMIN}>SUPERADMIN - ผู้ดูแลระบบสูงสุด</option>
                <option value={Role.ADMIN}>ADMIN - ผู้ดูแลระบบฝ่ายกำลังพล</option>
                <option value={Role.STAFF}>STAFF - เจ้าหน้าที่ธุรการ / สวัสดิการ</option>
                <option value={Role.COMMANDER}>COMMANDER - ผู้บังคับบัญชา / ผู้อนุมัติ</option>
                <option value={Role.AUDITOR}>AUDITOR - ผู้ตรวจสอบภายใน / สตง.</option>
                <option value={Role.READONLY}>READONLY - กำลังพล / ทายาท (อ่านอย่างเดียว)</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">สังกัด / หน่วยงาน</Label>
              <Input
                placeholder="เช่น กรมกำลังพลทหารบก"
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                className="text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">รหัสผ่านเริ่มต้น (Default Password)</Label>
              <Input
                type="password"
                value={newPassword}
                validationState={
                  !newPassword
                    ? "idle"
                    : evaluatePasswordStrength(newPassword).isValid
                    ? "valid"
                    : "warning"
                }
                onChange={(e) => setNewPassword(e.target.value)}
                className="text-xs font-mono"
              />
              <PasswordStrengthMeter password={newPassword} compact />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsAddModalOpen(false)} className="text-xs">
              ยกเลิก
            </Button>
            <Button
              size="sm"
              loading={creatingUser}
              loadingText="กำลังบันทึก..."
              onClick={handleCreateUser}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs"
            >
              บันทึกผู้ใช้งาน
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </PullToRefresh>
  );
}
