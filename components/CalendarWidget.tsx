"use client";
import React, { useState } from "react";
import { motion } from "motion/react";
import {
  format,
  isWeekend,
  isSameDay,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  addMonths,
  subMonths,
  getDay,
  addDays,
  subDays,
} from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

export interface Holiday {
  id: string;
  date: Date;
  name: string;
  type: "public" | "company" | "religious";
  color: string;
  description?: string;
}

export interface Leave {
  id: string;
  startDate: Date;
  endDate: Date;
  type: "annual" | "sick" | "casual" | "maternity" | "paternity";
  reason?: string;
  isHalfDay: boolean;
  color: string;
}

interface CalendarWidgetProps {
  selectedMonth: Date;
  holidays: Holiday[];
  leaves: Leave[];
  onHolidayAdd: (holiday: Omit<Holiday, "id">) => void;
  onHolidayEdit: (holiday: Holiday) => void;
  onHolidayDelete: (holidayId: string) => void;
  onLeaveAdd: (leave: Omit<Leave, "id">) => void;
  onLeaveEdit: (leave: Leave) => void;
  onLeaveDelete: (leaveId: string) => void;
  onMonthChange: (month: Date) => void;
  weekendWorkEnabled?: boolean;
  selectedWFODays: Date[];
  onWFODaysChange: (days: Date[]) => void;
  disableNavigation?: boolean;
}

const leaveTypes = [
  { value: "annual", label: "Annual Leave", color: "#3b82f6" },
  { value: "sick", label: "Sick Leave", color: "#ef4444" },
  { value: "casual", label: "Casual Leave", color: "#f59e0b" },
  { value: "maternity", label: "Maternity Leave", color: "#ec4899" },
  { value: "paternity", label: "Paternity Leave", color: "#8b5cf6" },
];

const holidayTypes = [
  { value: "public", label: "Public Holiday", color: "#ef4444" },
  { value: "company", label: "Company Holiday", color: "#f97316" },
  { value: "religious", label: "Religious Holiday", color: "#84cc16" },
];

export const CalendarWidget: React.FC<CalendarWidgetProps> = ({
  selectedMonth,
  holidays,
  leaves,
  onHolidayAdd,
  onHolidayEdit,
  onLeaveAdd,
  onLeaveEdit,
  onMonthChange,
  weekendWorkEnabled = false,
  selectedWFODays,
  onWFODaysChange,
  disableNavigation = false,
}) => {
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [dialogMode, setDialogMode] = useState<"holiday" | "leave">("leave");
  const [editingItem, setEditingItem] = useState<Holiday | Leave | null>(null);

  // Form states
  const [leaveForm, setLeaveForm] = useState({
    startDate: "",
    endDate: "",
    type: "annual" as Leave["type"],
    reason: "",
    isHalfDay: false,
  });

  const [holidayForm, setHolidayForm] = useState({
    date: "",
    name: "",
    type: "public" as Holiday["type"],
    description: "",
  });

  // Generate calendar grid
  const generateCalendarGrid = () => {
    const start = startOfMonth(selectedMonth);
    const end = endOfMonth(selectedMonth);
    const monthDays = eachDayOfInterval({ start, end });

    // Get first day of week for the month
    const firstDayOfWeek = getDay(start); // 0 = Sunday, 1 = Monday, etc.

    // Add empty cells for days before the first day of the month
    const leadingEmptyDays = Array.from({ length: firstDayOfWeek }, (_, i) =>
      subDays(start, firstDayOfWeek - i)
    );

    // Add days after the month to complete the grid
    const totalCells =
      Math.ceil((leadingEmptyDays.length + monthDays.length) / 7) * 7;
    const trailingEmptyDays = Array.from(
      {
        length: totalCells - leadingEmptyDays.length - monthDays.length,
      },
      (_, i) => addDays(end, i + 1)
    );

    return [...leadingEmptyDays, ...monthDays, ...trailingEmptyDays];
  };

  // Get working days calculation
  const getWorkingDaysInfo = () => {
    const start = startOfMonth(selectedMonth);
    const end = endOfMonth(selectedMonth);
    const today = new Date();
    const actualEnd = end > today ? today : end; // Don't count future days
    const allDays = eachDayOfInterval({ start, end: actualEnd });

    const totalDays = allDays.length;
    let weekends = 0;
    let publicHolidays = 0;
    let personalLeaves = 0;
    let workingDays = 0;

    allDays.forEach((day) => {
      const isWeekendDay = isWeekend(day);
      const isHoliday = holidays.some((h) => isSameDay(h.date, day));
      const isLeave = leaves.some(
        (l) => day >= l.startDate && day <= l.endDate
      );

      if (isWeekendDay) {
        weekends++;
        if (weekendWorkEnabled) workingDays++;
      } else if (isHoliday) {
        publicHolidays++;
      } else if (isLeave) {
        personalLeaves++;
      } else {
        workingDays++;
      }
    });

    return { totalDays, weekends, publicHolidays, personalLeaves, workingDays };
  };

  const handleAddLeave = () => {
    if (!leaveForm.startDate || !leaveForm.endDate) {
      toast.error("Please select start and end dates");
      return;
    }

    const startDate = new Date(leaveForm.startDate);
    const endDate = new Date(leaveForm.endDate);

    if (startDate > endDate) {
      toast.error("End date must be after start date");
      return;
    }

    const leaveType = leaveTypes.find((t) => t.value === leaveForm.type)!;

    const newLeave: Omit<Leave, "id"> = {
      startDate,
      endDate,
      type: leaveForm.type,
      reason: leaveForm.reason,
      isHalfDay: leaveForm.isHalfDay,
      color: leaveType.color,
    };

    if (editingItem && "startDate" in editingItem) {
      onLeaveEdit({ ...newLeave, id: editingItem.id });
      toast.success("Leave updated successfully");
    } else {
      onLeaveAdd(newLeave);
      toast.success("Leave added successfully");
    }

    resetForms();
    setShowAddDialog(false);
    setEditingItem(null);
  };

  const handleAddHoliday = () => {
    if (!holidayForm.date || !holidayForm.name) {
      toast.error("Please fill in all required fields");
      return;
    }

    const holidayType = holidayTypes.find((t) => t.value === holidayForm.type)!;

    const newHoliday: Omit<Holiday, "id"> = {
      date: new Date(holidayForm.date),
      name: holidayForm.name,
      type: holidayForm.type,
      description: holidayForm.description,
      color: holidayType.color,
    };

    if (editingItem && "name" in editingItem) {
      onHolidayEdit({ ...newHoliday, id: editingItem.id });
      toast.success("Holiday updated successfully");
    } else {
      onHolidayAdd(newHoliday);
      toast.success("Holiday added successfully");
    }

    resetForms();
    setShowAddDialog(false);
    setEditingItem(null);
  };

  const resetForms = () => {
    setLeaveForm({
      startDate: "",
      endDate: "",
      type: "annual",
      reason: "",
      isHalfDay: false,
    });
    setHolidayForm({
      date: "",
      name: "",
      type: "public",
      description: "",
    });
  };

  // Handle day click
  const handleDayClick = (date: Date) => {
    const isSelected = selectedWFODays.some((d) => isSameDay(d, date));

    if (isSelected) {
      onWFODaysChange(selectedWFODays.filter((d) => !isSameDay(d, date)));
    } else {
      onWFODaysChange([...selectedWFODays, date]);
    }
  };

  const renderDayButton = (date: Date, isCurrentMonth: boolean) => {
    const isSelected = selectedWFODays.some((d) => isSameDay(d, date));
    const isHoliday = holidays.find((h) => isSameDay(h.date, date));
    const isWeekendDay = isWeekend(date);
    const isToday = isSameDay(date, new Date());
    const isFutureDate = date > new Date(); // Disable future dates

    let buttonStyle =
      "relative flex items-center justify-center h-10 w-10 rounded-lg text-sm font-medium transition-all duration-200 hover:scale-110 transform-gpu";

    if (!isCurrentMonth || isFutureDate) {
      buttonStyle += " text-gray-500 opacity-30 cursor-not-allowed";
    } else if (isSelected) {
      // WFO day - bright blue
      buttonStyle +=
        " bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-500/25 border-2 border-blue-400";
    } else if (isHoliday) {
      // Holiday - red background
      buttonStyle +=
        " bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-500/25 border-2 border-red-400";
    } else if (isWeekendDay) {
      // Weekend - clear Non-WFO styling
      buttonStyle +=
        " bg-gray-600 text-gray-200 hover:bg-gray-500 border-2 border-gray-500";
    } else {
      // Regular Non-WFO day
      buttonStyle +=
        " bg-gray-700 text-gray-300 hover:bg-gray-600 border-2 border-gray-600";
    }

    if (isToday && isCurrentMonth) {
      buttonStyle +=
        " ring-2 ring-yellow-400 ring-offset-2 ring-offset-gray-900";
    }

    return (
      <button
        key={date.toISOString()}
        className={buttonStyle}
        onClick={() => isCurrentMonth && !isFutureDate && handleDayClick(date)}
        disabled={!isCurrentMonth || isFutureDate}
        type="button"
        title={
          isFutureDate
            ? "Future date - not selectable"
            : isCurrentMonth
            ? `${isSelected ? "WFO" : "Non-WFO"} - Click to toggle`
            : ""
        }
      >
        {date.getDate()}
        {isHoliday && isCurrentMonth && !isFutureDate && (
          <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-400 ring-1 ring-white" />
        )}
      </button>
    );
  };

  const calendarGrid = generateCalendarGrid();
  const workingDaysInfo = getWorkingDaysInfo();

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" />
              {format(selectedMonth, "MMMM yyyy")} Working Days
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-2">
              Click on any day to toggle between WFO (blue) and Non-WFO (gray)
            </p>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Instructions */}
            <div className="p-4 bg-blue-900/20 rounded-lg border border-blue-800">
              <h4 className="font-medium text-blue-100 mb-2">How to use:</h4>
              <ul className="text-sm text-blue-200 space-y-1">
                <li>
                  • <strong className="text-blue-300">Blue days</strong> = WFO
                  (Work from Office)
                </li>
                <li>
                  • <strong className="text-gray-300">Gray days</strong> =
                  Non-WFO (Work from Home)
                </li>
                <li>
                  • <strong>Weekdays default to WFO</strong>, weekends default
                  to Non-WFO
                </li>
                <li>
                  • <strong>Future dates are disabled</strong> - only past and
                  today can be selected
                </li>
                <li>
                  • <strong>Click any available day</strong> to toggle
                  WFO/Non-WFO
                </li>
              </ul>
            </div>

            {/* Custom Calendar Grid */}
            <div className="flex justify-center">
              <div className="w-full max-w-md">
                {/* Calendar Header with Navigation */}
                <div className="flex items-center justify-between mb-4">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      !disableNavigation &&
                      onMonthChange(subMonths(selectedMonth, 1))
                    }
                    disabled={disableNavigation}
                    className="h-8 w-8"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>

                  <h3 className="text-lg font-semibold">
                    {format(selectedMonth, "MMMM yyyy")}
                  </h3>

                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() =>
                      !disableNavigation &&
                      onMonthChange(addMonths(selectedMonth, 1))
                    }
                    disabled={disableNavigation}
                    className="h-8 w-8"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>

                {/* Days of Week Header */}
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => (
                    <div
                      key={day}
                      className="text-center text-sm font-medium text-muted-foreground py-2"
                    >
                      {day}
                    </div>
                  ))}
                </div>

                {/* Calendar Grid */}
                <div className="grid grid-cols-7 gap-1 p-2 bg-card rounded-lg border">
                  {calendarGrid.map((date, index) => {
                    const isCurrentMonth =
                      date.getMonth() === selectedMonth.getMonth();
                    return (
                      <div key={index} className="aspect-square">
                        {renderDayButton(date, isCurrentMonth)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Working Days Summary */}
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 bg-blue-900/20 rounded-lg border border-blue-800">
                <div className="text-2xl font-bold text-blue-400">
                  {selectedWFODays.filter((day) => day <= new Date()).length}
                </div>
                <div className="text-sm text-blue-300 mt-1">WFO Days</div>
              </div>
              <div className="text-center p-4 bg-gray-800 rounded-lg border border-gray-700">
                <div className="text-2xl font-bold text-gray-300">
                  {workingDaysInfo.totalDays -
                    selectedWFODays.filter((day) => day <= new Date()).length}
                </div>
                <div className="text-sm text-gray-400 mt-1">Non-WFO Days</div>
              </div>
              <div className="text-center p-4 bg-green-900/20 rounded-lg border border-green-800">
                <div className="text-2xl font-bold text-green-400">
                  {workingDaysInfo.totalDays}
                </div>
                <div className="text-sm text-green-300 mt-1">
                  Available Days
                </div>
              </div>
            </div>

            {/* Future Dates Info */}
            {selectedMonth.getMonth() === new Date().getMonth() &&
              selectedMonth.getFullYear() === new Date().getFullYear() && (
                <div className="p-3 bg-yellow-900/20 border border-yellow-800 rounded-lg">
                  <div className="text-sm text-yellow-200">
                    📅 <strong>Note:</strong> Future dates are disabled. Only
                    days up to today ({format(new Date(), "MMM d")}) can be
                    selected.
                  </div>
                </div>
              )}

            {/* Holidays Info */}
            {holidays.filter(
              (h) => h.date.getMonth() === selectedMonth.getMonth()
            ).length > 0 && (
              <div className="p-4 bg-red-900/20 rounded-lg border border-red-800">
                <h4 className="font-medium text-red-300 mb-2">
                  Public Holidays this Month
                </h4>
                <div className="flex flex-wrap gap-2">
                  {holidays
                    .filter(
                      (h) => h.date.getMonth() === selectedMonth.getMonth()
                    )
                    .map((holiday) => (
                      <Badge
                        key={holiday.id}
                        variant="secondary"
                        className="bg-red-900 text-red-200"
                      >
                        {holiday.name} ({format(holiday.date, "MMM d")})
                      </Badge>
                    ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Add/Edit Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit" : "Add"}{" "}
              {dialogMode === "holiday" ? "Holiday" : "Leave"}
            </DialogTitle>
            <DialogDescription>
              {dialogMode === "holiday"
                ? "Add a public, company, or religious holiday to the calendar"
                : "Add a personal leave period with start and end dates"}
            </DialogDescription>
          </DialogHeader>

          {dialogMode === "leave" ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Leave Type
                </label>
                <Select
                  value={leaveForm.type}
                  onValueChange={(value) =>
                    setLeaveForm((prev) => ({
                      ...prev,
                      type: value as Leave["type"],
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {leaveTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: type.color }}
                          />
                          {type.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Start Date
                  </label>
                  <Input
                    type="date"
                    value={leaveForm.startDate}
                    onChange={(e) =>
                      setLeaveForm((prev) => ({
                        ...prev,
                        startDate: e.target.value,
                      }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    End Date
                  </label>
                  <Input
                    type="date"
                    value={leaveForm.endDate}
                    onChange={(e) =>
                      setLeaveForm((prev) => ({
                        ...prev,
                        endDate: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  checked={leaveForm.isHalfDay}
                  onCheckedChange={(checked) =>
                    setLeaveForm((prev) => ({ ...prev, isHalfDay: checked }))
                  }
                />
                <label className="text-sm font-medium">Half Day</label>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Reason (Optional)
                </label>
                <Textarea
                  value={leaveForm.reason}
                  onChange={(e) =>
                    setLeaveForm((prev) => ({
                      ...prev,
                      reason: e.target.value,
                    }))
                  }
                  placeholder="Brief reason for leave"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Holiday Name
                </label>
                <Input
                  value={holidayForm.name}
                  onChange={(e) =>
                    setHolidayForm((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                  placeholder="e.g., Independence Day"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Date</label>
                <Input
                  type="date"
                  value={holidayForm.date}
                  onChange={(e) =>
                    setHolidayForm((prev) => ({
                      ...prev,
                      date: e.target.value,
                    }))
                  }
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Type</label>
                <Select
                  value={holidayForm.type}
                  onValueChange={(value) =>
                    setHolidayForm((prev) => ({
                      ...prev,
                      type: value as Holiday["type"],
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {holidayTypes.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center gap-2">
                          <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: type.color }}
                          />
                          {type.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Description (Optional)
                </label>
                <Textarea
                  value={holidayForm.description}
                  onChange={(e) =>
                    setHolidayForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Additional details about the holiday"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowAddDialog(false);
                setEditingItem(null);
                resetForms();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={
                dialogMode === "leave" ? handleAddLeave : handleAddHoliday
              }
            >
              {editingItem ? "Update" : "Add"}{" "}
              {dialogMode === "holiday" ? "Holiday" : "Leave"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
