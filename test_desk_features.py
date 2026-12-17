"""Isolated regression checks, no SMTP, LLM, or external network."""
import unittest
from unittest.mock import AsyncMock, patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from sqlalchemy.orm import sessionmaker

from app.database.models import Base, VerdictArticle, VerdictTopic
from app.api.routes import admin_ops, articles, workflow, publishing
from app.api.routes.auth import require_admin
from app.services import translation
from app.services.cache_service import cache_service
from app.services.desk_report import build_report, cycle_category
from app.services.image_identity import reserve_image


class DeskTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread":False})
        Base.metadata.create_all(self.engine)
        self.sessions = sessionmaker(self.engine)
        self.addCleanup(self.engine.dispose)
        for module in [admin_ops, articles, workflow, publishing, translation]:
            self.enterContext(patch.object(module, "SessionLocal", self.sessions))
        self.enterContext(patch("app.database.session.SessionLocal", self.sessions))
        cache_service.invalidate()
        self.api = FastAPI()
        for group in [admin_ops, articles, workflow, publishing]:
            self.api.include_router(group.router)
        self.client = TestClient(self.api)
        with self.sessions() as db:
            db.add(VerdictTopic(id=1,name="Privacy",canonical_name="privacy",category="Rights",jurisdiction="India"))
            for idx, state in enumerate(["PUBLISHED","DRAFT"],1):
                db.add(VerdictArticle(id=idx,topic_id=1,category="Rights",jurisdiction="India",
                    status=state,title="Legal guide",slug="guide-"+str(idx),meta_description="Guide",
                    content="Text",summary="Summary",primary_image_url="https://images.unsplash.com/photo-one?w=600"))
            db.commit()

    def admin(self):
        self.api.dependency_overrides[require_admin] = lambda: {"role":"ADMIN"}

    def test_admin_dashboard_connections(self):
        from app.api.routes import engagement, topics, automation
        from app.database.session import get_db
        self.enterContext(patch.object(admin_ops, "engine", self.engine))
        self.enterContext(patch.object(admin_ops, "_TABLES_READY", False))
        self.enterContext(patch.object(topics, "SessionLocal", self.sessions))
        self.enterContext(patch("app.services.scheduler_service.SessionLocal", self.sessions))

        def local_db():
            with self.sessions() as db:
                yield db

        self.api.dependency_overrides[get_db] = local_db
        self.admin()
        for module in (engagement, topics, automation):
            self.api.include_router(module.router)
        endpoints = {
            "/admin-ops/categories?summary=true": ["publishedToday", "dailyTarget", "rows"],
            "/admin-ops/desk-report": ["blocks", "topics", "categories", "publishTimeline"],
            "/admin-ops/server-usage": ["sampledAt", "cpu", "ram", "disk"],
            "/admin-ops/settings": ["settings", "integrations_status"],
            "/admin-ops/source-requests": ["requests"],
            "/admin-ops/users": ["users", "login_history"],
            "/automation/status": ["is_running", "daily_target"],
            "/publishing/stats": [],
            "/topics?limit=100": [],
            "/engagement/admin/comments": [],
            "/admin-ops/image-usage": [],
            "/admin-ops/categories": [],
        }
        for path, fields in endpoints.items():
            with self.subTest(path=path):
                result = self.client.get(path)
                self.assertEqual(result.status_code, 200)
                payload = result.json()
                for field in fields:
                    self.assertIn(field, payload.keys())
                if "?summary" in path:
                    self.assertEqual(payload["publishedToday"], 1)

    def test_public_access(self):
        for path in ["/admin-ops/categories","/admin-ops/provider-health","/admin-ops/server-usage",
                     "/admin-ops/desk-report","/admin-ops/ga4","/articles?status=ALL","/articles?status=DRAFT"]:
            self.assertEqual(self.client.get(path, headers={"host":"verdicts.in"}).status_code,404,path)
            self.assertEqual(self.client.get(path, headers={"host":"admin.verdicts.in"}).status_code,401,path)
        for path in ["/articles/id/2","/articles/slug/guide-2"]:
            self.assertEqual(self.client.get(path).status_code,404)
        self.assertEqual(self.client.get("/articles/slug/guide-1").status_code,200)

    def test_language_menu(self):
        import json
        from sqlalchemy import text
        with patch.object(admin_ops, "_ensure_tables"), self.sessions() as db:
            db.execute(text("CREATE TABLE admin_platform_settings(id INTEGER PRIMARY KEY, settings_json TEXT)"))
            for limited in (None, True):
                menu = {"enabledLanguages":["en"]}
                if limited:
                    menu.update(limitMenu=True, enabledLanguages=["gu"])
                db.execute(text("INSERT OR REPLACE INTO admin_platform_settings VALUES(1,:data)"),
                           {"data":json.dumps({"languages":menu})})
                db.commit()
                codes = self.client.get("/admin-ops/public/site-config").json()["enabledLanguages"]
                self.assertEqual(codes, ["en","gu"] if limited else ["en", *translation.LANGUAGES])

    def test_request_delivery(self):
        from sqlalchemy import text
        self.api.dependency_overrides[require_admin] = lambda: {"role":"SUPER_ADMIN","sub":"owner"}
        with patch.object(admin_ops, "_ensure_tables"), self.sessions() as db:
            db.execute(text("""CREATE TABLE admin_source_requests(id INTEGER PRIMARY KEY, requester_email TEXT,
                status TEXT, article_title TEXT, article_id INTEGER, rejection_reason TEXT,
                handled_by TEXT, updated_at TIMESTAMP, sent_email_body TEXT)"""))
            db.execute(text("INSERT INTO admin_source_requests(id,requester_email,status) VALUES(1,'reader@example.org','pending')"))
            db.commit()
            path = "/admin-ops/source-requests/1/"
            with patch.object(admin_ops,"_send_smtp_mail",side_effect=OSError()):
                self.assertEqual(self.client.post(path+"send-email",json={"body":"Sources"}).status_code,502)
                self.assertEqual(self.client.post(path+"reject",json={"reason":"Unavailable"}).status_code,502)
            self.assertEqual(db.scalar(text("SELECT status FROM admin_source_requests")), "pending")
            with patch.object(admin_ops,"_send_smtp_mail",return_value={"emailed":True}) as mail:
                self.assertEqual(self.client.post(path+"reject",json={"reason":"Unavailable"}).status_code,200)
                self.assertEqual(self.client.post(path+"reject",json={"reason":"Unavailable","notify_existing":True}).status_code,409)
                self.assertEqual(mail.call_count,1)

    def test_crawler_settings(self):
        from app.main import app
        client = TestClient(app, base_url="https://verdicts.in")
        with patch.object(admin_ops,"search_bots_allowed",return_value=True):
            self.assertEqual(client.get("/api/v1/health/live", headers={"user-agent":"Googlebot"}).status_code,200)
            self.assertEqual(client.get("/api/v1/health/live", headers={"user-agent":"GPTBot"}).status_code,403)
            self.assertNotIn("Allow: /",client.get("/robots.txt",headers={"host":"admin.verdicts.in"}).text)
        with patch.object(admin_ops,"search_bots_allowed",return_value=False):
            self.assertEqual(client.get("/api/v1/health/live",headers={"user-agent":"Googlebot"}).status_code,403)
            self.assertEqual(client.get("/admin").status_code,404)
            self.assertEqual(client.get("/api/v1/analytics/traffic").status_code,404)

    def test_source_lookup(self):
        from sqlalchemy import text
        with patch.object(admin_ops, "_ensure_tables"), self.sessions() as db:
            db.execute(text("""CREATE TABLE admin_source_requests(id INTEGER PRIMARY KEY, requester_email TEXT,
                status TEXT, article_title TEXT, article_id INTEGER, requester_name TEXT, url TEXT,
                jurisdiction_or_region TEXT, notes TEXT)"""))
            for code in ["VD-0001","VD-0002"]:
                response=self.client.post("/admin-ops/public/source-request",json={
                    "article_code_or_url":code,"requester_email":"reader@example.org","requester_name":"Reader"})
                self.assertEqual(response.status_code,200)
            self.assertEqual(db.execute(text("SELECT article_id FROM admin_source_requests ORDER BY id")).scalars().all(),[1,None])

    def test_media_usage(self):
        path = "/admin-ops/image-usage"
        self.assertEqual(self.client.get(path).status_code,404)
        self.admin()
        self.assertEqual(self.client.get(path).json()[0]["uses"],1)
        with self.sessions() as db:
            row = db.get(VerdictArticle,2)
            row.status = "PUBLISHED"
            row.primary_image_url = "https://images.unsplash.com/photo-one?w=200"
            db.commit()
            self.assertEqual([r["uses"] for r in self.client.get(path).json()],[2,2])
            row.primary_image_url = None
            db.commit()
            self.assertEqual([r["uses"] for r in self.client.get(path).json()],[0,1])

    def test_image_replacement_and_pin(self):
        url = "/publishing/articles/1/image"
        self.assertEqual(self.client.post(url).status_code,404)
        self.admin()
        with patch("app.graph.nodes.image_node", new_callable=AsyncMock) as node:
            node.return_value = {"image":{}}
            self.assertEqual(self.client.post(url).status_code,409)
            with self.sessions() as db:
                self.assertIn("photo-one", db.get(VerdictArticle,1).primary_image_url)
            node.return_value = {"image":{"url":"https://images.unsplash.com/photo-two","caption":"Court"}}
            self.assertEqual(self.client.post(url).json()["image_caption"],"Court")
            self.assertEqual(self.client.post(url).status_code,409)
        self.assertEqual(self.client.post("/publishing/articles/2/pin").status_code,409)
        self.assertTrue(self.client.post("/publishing/articles/1/pin").json()["pinned"])
        self.assertFalse(self.client.post("/publishing/articles/1/pin").json()["pinned"])

    def test_india_tracker(self):
        from app.services.desk_report import cycle_selection
        self.admin()
        url = "/admin-ops/categories"
        rows = self.client.get(url + "?summary=true").json()["rows"]
        court, law = "Indian High Courts", "Indian State Laws"
        self.assertEqual([r["name"] for r in rows[-2:]], [court, law])
        self.assertEqual(len(rows[-1]["subtopics"]), 36)
        self.assertEqual(self.client.put(url, json=["Rights", court, law]).status_code, 200)
        for name, states in [(court, ["Goa", "Gujarat"]), (law, ["Kerala", "Delhi"])]:
            self.assertEqual(self.client.put(url+"/subtopics", json={"name":name,"subtopics":states}).status_code, 200)
        self.assertEqual([cycle_selection(i) for i in range(1, 8)],
            [("Rights",None),(court,"Goa"),(law,"Kerala"),("Rights",None),
             (court,"Gujarat"),(law,"Delhi"),("Rights",None)])
        for invalid in [[], ["Bombay High Court"]]:
            self.assertEqual(self.client.put(url+"/subtopics", json={"name":court,"subtopics":invalid}).status_code, 422)

    def test_categories(self):
        self.admin()
        self.assertEqual(self.client.put("/admin-ops/categories", json=["A","a"]).status_code,422)
        self.assertEqual(self.client.put("/admin-ops/categories", json=["A","B","C"]).status_code,200)
        self.assertEqual([cycle_category(i) for i in range(1,5)],["A","B","C","A"])
        from app.services.desk_report import cycle_selection
        for name, topics in [("A",["Appeals","Remedies"]),("B",["Privacy","Speech"])]:
            self.assertEqual(self.client.put("/admin-ops/categories/subtopics",json={"name":name,"subtopics":topics}).status_code,200)
        self.assertEqual([cycle_selection(i) for i in range(1,8)],
            [("A","Appeals"),("B","Privacy"),("C",None),("A","Remedies"),("B","Speech"),("C",None),("A","Appeals")])
        targets = [item["target"] for item in self.client.get("/admin-ops/categories").json()]
        self.assertLessEqual(max(targets)-min(targets),1)
        self.assertEqual(sum(targets),admin_ops.get_settings().DAILY_ARTICLE_LIMIT)

    def test_report_and_image(self):
        self.admin()
        data = self.client.get("/admin-ops/desk-report").json()
        self.assertEqual(data["categories"]["Rights"], 1)
        self.assertGreaterEqual(len(data["categories"]), 14)
        self.assertEqual(len(data["publishTimeline"]),24)
        with self.sessions() as db:
            self.assertFalse(reserve_image(db,{"image_url":"https://images.unsplash.com/photo-one?w=900"}))
        self.assertEqual(self.client.get("/admin-ops/server-usage").status_code,200)

    def test_translation(self):
        with patch.object(translation,"_generate",return_value=dict(title="A",content="B",summary="C")) as gen:
            for _ in range(2):
                self.assertEqual(self.client.post("/articles/id/1/translation/gu").json()["content"],"B")
            self.assertEqual(gen.call_count,1)
            self.assertEqual(self.client.post("/articles/id/2/translation/gu").status_code,404)
            self.assertEqual(self.client.get("/articles/translations/gu?ids=1").json()["1"]["title"],"A")

    def test_background_job(self):
        self.admin()
        with patch.object(workflow,"run_verdict_pipeline",new=AsyncMock(return_value={
             "published_article_id":2,"status":"DRAFT"})) as generate:
            result = self.client.post("/workflow/jobs",json={"mode":"draft","name":"Example"})
            self.assertEqual(result.status_code,202)
            self.assertEqual(generate.await_args.kwargs["mode"],"draft")
            self.assertEqual(self.client.get("/workflow/jobs/"+result.json()["id"]).json()["status"],"DRAFT")

    def test_decision_layers(self):
        from app.services.desk_dedup import prior_topic, prior_article, source_key
        from app.database.models import VerdictSource
        with self.sessions() as db:
            db.add(VerdictSource(fingerprint=source_key("https://example.org/a?utm_source=x"), article_id=1))
            db.get(VerdictTopic,1).status = "GENERATED"
            body = " ".join(str(i) for i in range(150))
            db.get(VerdictArticle,1).content = body
            db.commit()
            self.assertTrue(prior_topic(db, {"source_url":"https://example.org/a"})["is_duplicate"])
            self.assertTrue(prior_topic(db, {"canonical_name":"privacy"})["is_duplicate"])
            self.assertTrue(prior_article(db, {"article":{"title":"Other","content":body}})["is_duplicate"])
            self.assertTrue(prior_article(db, {"article":{"title":"Legal guide"}})["is_duplicate"])
            self.assertEqual(build_report(db)["blocks"], {1:1,2:1,3:1,4:1})

    def test_pipeline_discovery_and_rolling_counts(self):
        import asyncio
        from datetime import datetime, timedelta
        from app.database.models import DeskDecision
        from app.services.discovery_service import DiscoveryService
        self.admin()
        now = datetime(2026, 5, 2, 12, 30)
        with self.sessions() as db:
            service = DiscoveryService(db)
            news = [{"title": "Privacy"}, {"title": "Privacy!"}, {"title": "New case"}]
            with patch("app.services.research_service.ResearchService.fetch_latest_news",
                       new=AsyncMock(side_effect=[news, news[:2]])):
                result = asyncio.run(service.discover_new_verdict(target_category="Test Only"))
                self.assertEqual(result["name"], "New case")
                with self.assertRaises(RuntimeError):
                    asyncio.run(service.discover_new_verdict(target_category="Test Only"))
            self.assertEqual(build_report(db)["discoverySkips"], 2)
            db.add_all(DeskDecision(layer=1, reason="Source URL", created_at=now-timedelta(minutes=m))
                       for m in [1439, 1441, -1])
            db.commit()
            with patch("app.services.desk_report.datetime") as clock:
                clock.utcnow.return_value = now
                report = build_report(db)
                self.assertEqual(report["blocks"], {1: 1})
                self.assertEqual(report["lastBlockedAt"], "2026-05-01T12:31:00Z")

    def test_pipeline_repeated_values(self):
        self.admin()
        with self.sessions() as db:
            first, second = (db.get(VerdictArticle, i) for i in (1, 2))
            first.case_name, second.case_name = "Test Case", " test case "
            self.assertFalse(any(build_report(db)["repeats"].values()))
            second.status = "PUBLISHED"
            db.commit()
            report = self.client.get("/admin-ops/desk-report").json()
            self.assertEqual(report["repeats"], {"Title":1, "Slug":0, "Image URL":1, "Case name":1})
            second.primary_image_url = first.primary_image_url.replace("photo-one", "Photo-One")
            db.commit()
            self.assertEqual(build_report(db)["repeats"]["Image URL"], 0)

    def test_missing_sources_go_to_review(self):
        from app.graph.nodes import quality_node
        import asyncio
        state = dict(article={"content":"Legal analysis"}, topic={}, research={"sources":[]})
        result = asyncio.run(quality_node(state))
        self.assertFalse(result["evaluation"]["passed"])
        self.assertTrue(result["evaluation"]["missing_sources"])

    def test_publish_modes(self):
        from app.graph.nodes import publisher_node
        from types import SimpleNamespace
        import asyncio
        with patch("app.graph.nodes.SessionLocal",self.sessions), patch(
                "app.graph.nodes.PublisherService.publish_article",
                new=AsyncMock(return_value=SimpleNamespace(id=99))) as save:
            for mode,passed,expected in [("publish",True,"PUBLISHED"),("buffer",True,"READY"),
                    ("draft",True,"DRAFT"),("publish",False,"IN_REVIEW")]:
                asyncio.run(publisher_node(dict(article={"title":"New case"},mode=mode,evaluation={"passed":passed})))
                self.assertEqual(save.await_args.kwargs["status"],expected)

    def test_signin_mail_transport(self):
        from app.api.routes import auth
        from types import SimpleNamespace
        from fastapi import HTTPException
        cfg = SimpleNamespace(SMTP_HOST="smtp.gmail.com", SMTP_PORT=587, SMTP_USERNAME="sender@example.org",
                              SMTP_FROM_EMAIL="", SMTP_PASSWORD="test pass", SMTP_USE_TLS=True)
        with patch.object(auth,"settings",cfg), patch.object(auth.smtplib,"SMTP") as plain, patch.object(auth.smtplib,"SMTP_SSL") as tls:
            plain.return_value.send_message.return_value = {}
            auth._send_login_code("recipient@example.org","123456")
            plain.return_value.starttls.assert_called_once()
            plain.return_value.login.assert_called_once_with("sender@example.org","testpass")
            self.assertEqual(plain.return_value.send_message.call_args.args[0]["To"],"recipient@example.org")
            cfg.SMTP_PORT=465
            tls.return_value.login.side_effect=auth.smtplib.SMTPAuthenticationError(535,b"private server reply")
            with self.assertLogs(level="ERROR") as logs, self.assertRaises(HTTPException) as error:
                auth._send_login_code("recipient@example.org","123456")
            self.assertEqual(error.exception.status_code,502)
            self.assertIn("stage=authenticate",logs.output[0])
            self.assertNotIn("private server reply",logs.output[0])
            tls.return_value.starttls.assert_not_called()
            tls.return_value.send_message.assert_not_called()
            tls.return_value.close.assert_called_once()

    def test_team_signin_and_revocation(self):
        from app.api.routes import auth
        from app.database.models import TeamLogin
        from sqlalchemy import text
        from types import SimpleNamespace
        from starlette.requests import Request
        from fastapi import Response, HTTPException
        from fastapi.security import HTTPAuthorizationCredentials
        cfg = SimpleNamespace(ADMIN_USERNAME="owner",ADMIN_PASSWORD="owner-test",
            TEAM_PASSWORD="team-test", ADMIN_EMAIL="owner@example.org", JWT_ACCESS_TOKEN_EXPIRE_MINUTES=15,
            JWT_ALGORITHM="HS256",JWT_SECRET_KEY="x"*40,APP_ENV="testing",
            cookie_secure_flag=False,COOKIE_SECURE=False,COOKIE_SAMESITE="lax",COOKIE_DOMAIN="")
        self.enterContext(patch.object(auth,"settings",cfg))
        self.enterContext(patch.object(auth,"SessionLocal",self.sessions))
        self.enterContext(patch.object(auth,"_check_ip_lockout",return_value=0))
        self.enterContext(patch.object(auth,"_clear_failed_attempts"))
        self.enterContext(patch.object(auth,"_record_failed_attempt",return_value=(2,0)))
        request = Request({"type":"http","headers":[(b"host",b"admin.verdicts.in")],"path":"/api/v1/admin-ops/desk-report",
                           "method":"GET","scheme":"https","client":("127.0.0.1",1234),"server":("test",443)})
        with self.sessions() as db:
            db.execute(text("CREATE TABLE admin_team_users(id INTEGER PRIMARY KEY,name TEXT,email TEXT,role TEXT,totp_secret TEXT,totp_enabled BOOLEAN,totp_required BOOLEAN,status TEXT,last_active_at TIMESTAMP,created_at TIMESTAMP)"))
            db.execute(text("CREATE TABLE admin_login_history(user_email TEXT,role TEXT,ip_address TEXT,user_agent TEXT,method TEXT,success BOOLEAN)"))
            db.commit()
            self.enterContext(patch.object(admin_ops, "_ensure_tables"))
            self.enterContext(patch.object(admin_ops, "get_settings", return_value=cfg))
            invite = admin_ops.InviteUserPayload(username="Reviewer",email="test@example.org",role="Viewer")
            admin_ops.invite_admin_user(invite,request,{"sub":"owner"})
            req=auth.LoginRequest(username="Reviewer",password="team-test")
            for password, expected in [("", "missing"), ("owner-test", "same_as_owner")]:
                with patch.object(cfg, "TEAM_PASSWORD", password):
                    self.assertEqual(auth.team_password_status(),expected)
                    if password:
                        continue
                    with self.assertRaises(HTTPException) as denied:
                        auth.login(auth.LoginRequest(username="reviewer",password=password),request,Response(),db)
                    self.assertEqual(denied.exception.status_code,401)
            self.assertEqual(auth.team_password_status(),"configured")
            send = self.enterContext(patch.object(auth, "_send_login_code"))
            owner = auth.LoginRequest(username="owner", password="owner-test")
            public = Request({**request.scope, "headers":[(b"host",b"verdicts.in")]})
            with self.assertRaises(HTTPException):
                auth.login(owner,public,Response(),db)
            send.assert_not_called()
            self.assertEqual(auth.login(owner,request,Response(),db)["status"], "otp_required")
            self.assertEqual(send.call_args.args[0], "owner@example.org")
            owner.code = send.call_args.args[1]
            self.assertEqual(auth.login(owner,request,Response(),db)["role"], "SUPER_ADMIN")
            challenge = auth.login(req,request,Response(),db)
            self.assertEqual(challenge, {"status":"otp_required","masked_email":"t***t@example.org"})
            self.assertEqual(send.call_args.args[0], "test@example.org")
            req.code=send.call_args.args[1]
            result=auth.login(req,request,Response(),db)
            with self.assertRaises(HTTPException):
                auth.login(req,request,Response(),db)
            creds=HTTPAuthorizationCredentials(scheme="Bearer",credentials=result["access_token"])
            self.assertEqual(auth.require_admin(request,creds)["role"],"TEAM")
            request.scope["method"]="POST"
            with self.assertRaises(HTTPException):
                auth.require_admin(request,creds)
            request.scope["method"]="GET"
            db.query(TeamLogin).delete()
            db.commit()
            with self.assertRaises(HTTPException):
                auth.require_admin(request,creds)
