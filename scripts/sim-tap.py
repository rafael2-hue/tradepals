#!/usr/bin/env python3
"""Tap the iOS Simulator at device-logical coordinates (390×844 for iPhone 16e)."""
import sys, time, subprocess, Quartz

TITLE_BAR_OFFSET = 28  # simulator title bar

def get_sim_window():
    opts = Quartz.kCGWindowListOptionOnScreenOnly | Quartz.kCGWindowListExcludeDesktopElements
    for w in Quartz.CGWindowListCopyWindowInfo(opts, Quartz.kCGNullWindowID):
        if w.get("kCGWindowOwnerName") == "Simulator":
            b = w["kCGWindowBounds"]
            return float(b["X"]), float(b["Y"]), float(b["Width"]), float(b["Height"])
    return None

def tap(device_x, device_y):
    win = get_sim_window()
    if not win:
        print("Simulator window not found"); sys.exit(1)
    wx, wy, ww, wh = win
    content_h = wh - TITLE_BAR_OFFSET
    scale_x = ww / 390.0
    scale_y = content_h / 844.0
    sx = wx + device_x * scale_x
    sy = wy + TITLE_BAR_OFFSET + device_y * scale_y
    p = Quartz.CGPointMake(sx, sy)
    Quartz.CGEventPost(Quartz.kCGHIDEventTap,
        Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseDown, p, Quartz.kCGMouseButtonLeft))
    time.sleep(0.05)
    Quartz.CGEventPost(Quartz.kCGHIDEventTap,
        Quartz.CGEventCreateMouseEvent(None, Quartz.kCGEventLeftMouseUp, p, Quartz.kCGMouseButtonLeft))
    print(f"Tapped ({device_x}, {device_y}) -> screen ({sx:.0f}, {sy:.0f})")

if __name__ == "__main__":
    tap(float(sys.argv[1]), float(sys.argv[2]))
