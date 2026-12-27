import ctypes
import threading
import uuid
from ctypes import wintypes

user32 = ctypes.WinDLL("user32", use_last_error=True)
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

LRESULT = wintypes.LPARAM
WNDPROC = ctypes.WINFUNCTYPE(LRESULT, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)
LID_GUID = uuid.UUID("ba3e0f4d-b817-4094-a2d1-d56379e6a0f3").bytes_le


class WNDCLASS(ctypes.Structure):
    _fields_ = [("style", wintypes.UINT), ("lpfnWndProc", WNDPROC),
                ("cbClsExtra", ctypes.c_int), ("cbWndExtra", ctypes.c_int),
                ("hInstance", wintypes.HINSTANCE), ("hIcon", wintypes.HANDLE),
                ("hCursor", wintypes.HANDLE), ("hbrBackground", wintypes.HANDLE),
                ("lpszMenuName", wintypes.LPCWSTR), ("lpszClassName", wintypes.LPCWSTR)]


class PowerSetting(ctypes.Structure):
    _fields_ = [("guid", ctypes.c_ubyte * 16), ("length", wintypes.DWORD),
                ("data", ctypes.c_ubyte)]


kernel32.GetModuleHandleW.restype = wintypes.HMODULE
kernel32.GetModuleHandleW.argtypes = [wintypes.LPCWSTR]
user32.DefWindowProcW.restype = LRESULT
user32.DefWindowProcW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
user32.CreateWindowExW.restype = wintypes.HWND
user32.CreateWindowExW.argtypes = [
    wintypes.DWORD, wintypes.LPCWSTR, wintypes.LPCWSTR, wintypes.DWORD,
    ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
    wintypes.HWND, wintypes.HMENU, wintypes.HINSTANCE, wintypes.LPVOID]
user32.RegisterPowerSettingNotification.argtypes = [wintypes.HANDLE, ctypes.c_void_p, wintypes.DWORD]
user32.RegisterSuspendResumeNotification.argtypes = [wintypes.HANDLE, wintypes.DWORD]


def _run(on_event):
    lid_state = None

    def window_proc(hwnd, message, wparam, lparam):
        nonlocal lid_state
        if message == 0x0218:  # WM_POWERBROADCAST
            if wparam == 0x0004:
                on_event("LAPTOP_SLEEP")
            elif wparam == 0x0012:
                on_event("LAPTOP_RESUMED")
            elif wparam == 0x8013:
                setting = PowerSetting.from_address(lparam)
                if bytes(setting.guid) == LID_GUID:
                    # the first message only reports the current state
                    if lid_state is not None and setting.data == 0 and lid_state != 0:
                        on_event("LAPTOP_LID_CLOSED")
                    if lid_state == 0 and setting.data != 0:
                        on_event("LAPTOP_LID_OPENED")
                    lid_state = setting.data
            return 1
        if message == 0x0016 and wparam:  # WM_ENDSESSION: shutdown or logoff
            on_event("SYSTEM_SHUTDOWN")
            return 0
        return user32.DefWindowProcW(hwnd, message, wparam, lparam)

    proc = WNDPROC(window_proc)
    instance = kernel32.GetModuleHandleW(None)
    cls = WNDCLASS(lpfnWndProc=proc, hInstance=instance, lpszClassName="SmartHRMSAgent")
    if not user32.RegisterClassW(ctypes.byref(cls)):
        raise ctypes.WinError(ctypes.get_last_error())
    hwnd = user32.CreateWindowExW(0, cls.lpszClassName, "SmartHRMS", 0, 0, 0, 0, 0,
                                  None, None, instance, None)
    if not hwnd:
        raise ctypes.WinError(ctypes.get_last_error())
    guid = (ctypes.c_ubyte * 16).from_buffer_copy(LID_GUID)
    user32.RegisterPowerSettingNotification(hwnd, ctypes.byref(guid), 0)
    user32.RegisterSuspendResumeNotification(hwnd, 0)

    message = wintypes.MSG()
    while user32.GetMessageW(ctypes.byref(message), None, 0, 0) > 0:
        user32.TranslateMessage(ctypes.byref(message))
        user32.DispatchMessageW(ctypes.byref(message))


def start(on_event):
    threading.Thread(target=_run, args=(on_event,), daemon=True).start()
