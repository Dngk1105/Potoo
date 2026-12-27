from potoo_worker.health import MAX_REST_S, REST_S, Health, Renewals, Rest, wait_after


def play(health: Health, seconds: float, got: float, sent: float, start: float = 0.0) -> str | None:
    """Pictures at `got` and `sent` a second; what the machine thinks at the end."""
    for i in range(int(seconds * got)):
        health.got(start + i / got)
    for i in range(int(seconds * sent)):
        health.sent(start + i / sent)
    return health.weak(start + seconds)


def test_a_machine_that_keeps_up_stays():
    assert play(Health(15), 20, got=24, sent=14) is None


def test_a_machine_that_falls_behind_gives_up():
    assert play(Health(15), 20, got=24, sent=5) == "too slow"


def test_starting_the_model_is_not_slowness():
    assert play(Health(15), 5, got=24, sent=1) is None


def test_a_person_with_few_pictures_is_not_the_machines_fault():
    assert play(Health(15), 20, got=3, sent=1) is None


def test_poor_connection_has_to_last():
    health = Health(15)
    health.connection(0, poor=True)
    assert health.weak(3) is None
    health.connection(3, poor=False)
    health.connection(5, poor=True)
    assert health.weak(8) is None
    assert health.weak(9.1) == "poor connection"


def test_livekit_reports_quality_the_way_the_session_compares_it():
    from livekit import rtc

    # The event carries a plain number.
    assert 0 in (rtc.ConnectionQuality.QUALITY_POOR, rtc.ConnectionQuality.QUALITY_LOST)


def test_two_bad_renewals_in_a_row():
    renewals = Renewals()
    assert not renewals.done(2.0, ok=True)
    assert not renewals.done(0.1, ok=True)
    assert not renewals.done(0.1, ok=False)
    assert renewals.done(3.0, ok=True)


def test_rest_grows_and_is_forgiven():
    rest = Rest()
    rest.start(100)
    assert rest.resting(100 + REST_S - 1)
    rest.start(101)  # another job of the same machine
    assert not rest.resting(100 + REST_S)
    rest.start(140)
    assert rest.length == REST_S * 2
    rest.start(140 + REST_S * 2 + MAX_REST_S)
    assert rest.length == REST_S


def test_busy_machines_ask_later():
    assert wait_after(0, 1.0) < wait_after(1, 1.0) < wait_after(3, 1.0)


def test_the_worker_asks_for_the_middle_layer():
    from livekit import rtc

    from potoo_worker.session import ask_middle_layer

    asked = []

    class Simulcast:
        def set_video_quality(self, quality):
            asked.append(quality)

    class OneSize:
        def set_video_quality(self, _quality):
            raise ValueError("requires a simulcasted publication")

    ask_middle_layer(Simulcast())
    ask_middle_layer(OneSize())
    assert asked == [rtc.VideoQuality.VIDEO_QUALITY_MEDIUM]
