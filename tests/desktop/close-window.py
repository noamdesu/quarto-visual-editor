"""Asks one window of a running app to close, as its title bar does. Usage: close-window.py <pid> <index>

Windows are numbered in the order they were made. The virtual display has no window manager to ask instead.
"""
import ctypes
import os
import sys
from ctypes import POINTER, Structure, byref, c_char_p, c_int, c_long, c_uint, c_ulong, c_void_p

pid, index = sys.argv[1], int(sys.argv[2])
with open(f"/proc/{pid}/environ", "rb") as file:
    app = dict(entry.split(b"=", 1) for entry in file.read().split(b"\0") if b"=" in entry)
os.environ["XAUTHORITY"] = os.fsdecode(app.get(b"XAUTHORITY", b""))


class ClientMessage(Structure):
    _fields_ = [("type", c_int), ("serial", c_ulong), ("send_event", c_int), ("display", c_void_p), ("window", c_ulong),
                ("message_type", c_ulong), ("format", c_int), ("data", c_long * 5), ("padding", c_long * 24)]


x = ctypes.CDLL("libX11.so.6")
x.XOpenDisplay.restype = c_void_p
x.XOpenDisplay.argtypes = [c_char_p]
x.XInternAtom.restype = c_ulong
x.XInternAtom.argtypes = [c_void_p, c_char_p, c_int]
x.XDefaultRootWindow.restype = c_ulong
x.XDefaultRootWindow.argtypes = [c_void_p]
x.XQueryTree.argtypes = [c_void_p, c_ulong, POINTER(c_ulong), POINTER(c_ulong), POINTER(POINTER(c_ulong)), POINTER(c_uint)]
x.XGetWMProtocols.argtypes = [c_void_p, c_ulong, POINTER(POINTER(c_ulong)), POINTER(c_int)]
x.XFetchName.argtypes = [c_void_p, c_ulong, POINTER(c_char_p)]
x.XSendEvent.argtypes = [c_void_p, c_ulong, c_int, c_long, c_void_p]
x.XCloseDisplay.argtypes = [c_void_p]

display = x.XOpenDisplay(app[b"DISPLAY"])
protocols, delete = (x.XInternAtom(display, name, 0) for name in (b"WM_PROTOCOLS", b"WM_DELETE_WINDOW"))
root, parent, children, count = c_ulong(), c_ulong(), POINTER(c_ulong)(), c_uint()
x.XQueryTree(display, x.XDefaultRootWindow(display), byref(root), byref(parent), byref(children), byref(count))


def closable(window):
    atoms, number, title = POINTER(c_ulong)(), c_int(), c_char_p()
    # GTK keeps a hidden window of its own.
    return x.XFetchName(display, window, byref(title)) and title.value == b"Quarto Visual Editor" and x.XGetWMProtocols(display, window, byref(atoms), byref(number)) and delete in atoms[: number.value]


windows = sorted(window for window in children[: count.value] if closable(window))
message = ClientMessage(type=33, window=windows[index], message_type=protocols, format=32)
message.data[0] = delete
x.XSendEvent(display, windows[index], 0, 0, byref(message))
x.XCloseDisplay(display)
