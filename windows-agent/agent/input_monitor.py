import ctypes
from ctypes import wintypes


class LastInput(ctypes.Structure):
    _fields_ = [("cbSize", wintypes.UINT), ("dwTime", wintypes.DWORD)]


def idle_seconds() -> int:
    info = LastInput(cbSize=ctypes.sizeof(LastInput))
    if not ctypes.windll.user32.GetLastInputInfo(ctypes.byref(info)):
        raise ctypes.WinError()
    tick = ctypes.windll.kernel32.GetTickCount
    tick.restype = wintypes.DWORD
    return ((tick() - info.dwTime) & 0xFFFFFFFF) // 1000