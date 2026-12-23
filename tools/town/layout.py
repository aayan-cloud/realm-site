"""One Night on Main Street: the fixed layout. Units are metres, Z is up.
The hero shop stands on the corner. Its front faces -Y (the main road), its side faces -X (the side street).
Do not move these numbers without re-checking both framings (wide 16:9 and tall 9:19.5)."""
SHOP = dict(x0=0.0, x1=11.5, y0=0.0, y1=9.5, ground=3.35, sign_z0=3.45, sign_z1=4.65, top=8.9, chamfer=1.7)
WALK_FRONT = 3.4        # pavement depth in front of the shops (y from -3.4 to 0)
WALK_SIDE = 3.0         # pavement beside the shop (x from -3.0 to 0)
ROAD_Y = (-27.0, -3.4)  # main road band (wide, so the tall framing has wet road all the way to the bottom edge)
ROAD_X = (-12.6, -3.0)  # side street band
KERB = 0.16
# (name, x0, x1, height, storeys) running right from the hero shop
RIGHT = [("n1", 11.5, 19.0, 7.2, 2), ("n2", 19.0, 28.5, 9.6, 3), ("n3", 28.5, 36.0, 6.0, 1), ("n4", 36.0, 47.0, 8.4, 2), ("n5", 47.0, 58.0, 10.5, 3)]
# across the side street, running left
LEFT = [("w1", -24.5, -15.6, 8.6, 2), ("w2", -34.0, -24.5, 6.6, 1), ("w3", -46.0, -34.0, 9.8, 3)]
# up the side street behind the hero shop (y0, y1, height)
BACK = [("b1", 9.5, 19.0, 6.4), ("b2", 19.0, 30.0, 8.2)]
LAMPS = [(-2.5, 5.2), (13.4, -2.9), (27.0, -2.9), (41.0, -2.9), (-14.2, -2.7), (-2.5, 21.0), (24.0, -14.3)]
SIGN = dict(x0=1.3, x1=10.2, z0=3.70, z1=4.42, y=-0.34)  # the lit business name lives inside this rectangle, facing -Y
# key: (pos, look, vertical fov) for wide and tall screens
CAMS = {
    # k0 hero, 9:47 PM: the left 45% of the wide frame stays dark and calm for the headline; tall keeps the sky clear and the WHOLE sign in frame
    "k0": dict(wide=((-7.6, -14.8, 1.55), (-1.35, 0.0, 3.75), 37), tall=((-3.2, -21.5, 1.7), (5.05, 0.0, 4.9), 57)),
    # k1 the shop window, seen from the pavement
    # (the words sit along the bottom of the frame; on tall screens an angled view keeps the whole sign in the picture)
    "k1": dict(wide=((3.9, -9.6, 1.7), (5.75, 0.0, 2.2), 40), tall=((-5.6, -8.6, 1.6), (3.79, -1.13, 2.0), 54)),
    # k2 looking up at the bedroom windows over the shop
    "k2": dict(wide=((-4.9, -11.4, 1.6), (1.6, 0.0, 4.9), 36), tall=((-2.4, -15.5, 1.7), (5.0, 0.0, 6.4), 52)),
    # k3 the whole street from above, lights coming on one by one
    "k3": dict(wide=((-19.0, -25.0, 10.5), (3.4, 8.9, 1.6), 42), tall=((-16.0, -33.0, 13.0), (7.5, 3.0, 3.0), 52)),
    # k4 dawn, back at eye level
    "k4": dict(wide=((-6.2, -15.6, 1.6), (0.9, 0.0, 3.9), 37), tall=((-2.6, -21.5, 1.7), (5.2, 0.0, 5.2), 57)),
}
