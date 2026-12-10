#!/usr/bin/env python3
"""
Generate a clean, focused Word Document (.docx) containing ONLY the 5 requested topics:
1. Use Case Diagram (from Project Proposal)
2. Activity Diagram (3 generated diagrams)
3. List of Planned Works
4. List of Completed Works
5. Proof of Completed Works (Selected Pothe UI screenshots)
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn


def set_cell_margins(cell, top=60, bottom=60, left=80, right=80):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement('w:tcMar')
    for m, val in [('top', top), ('bottom', bottom), ('left', left), ('right', right)]:
        node = OxmlElement(f'w:{m}')
        node.set(qn('w:w'), str(val))
        node.set(qn('w:type'), 'dxa')
        tcMar.append(node)
    tcPr.append(tcMar)


def set_cell_shading(cell, color_hex):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    tcPr.append(shd)


def set_cell_border(cell, **kwargs):
    tcPr = cell._tc.get_or_add_tcPr()
    tcBorders = OxmlElement('w:tcBorders')
    for b_name in ['top', 'left', 'bottom', 'right']:
        if b_name in kwargs:
            edge = OxmlElement(f'w:{b_name}')
            for key, val in kwargs[b_name].items():
                edge.set(qn(f'w:{key}'), str(val))
            tcBorders.append(edge)
    tcPr.append(tcBorders)


def add_topic_heading(doc, text, primary_color):
    h = doc.add_heading(level=1)
    h.paragraph_format.space_before = Pt(8)
    h.paragraph_format.space_after = Pt(8)
    r = h.add_run(text)
    r.font.name = 'Calibri'
    r.font.size = Pt(16)
    r.font.bold = True
    r.font.color.rgb = primary_color
    return h


def create_document():
    doc = docx.Document()

    section = doc.sections[0]
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.75)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)

    C_PRIMARY = RGBColor(4, 78, 50)
    C_DARK = RGBColor(30, 41, 59)

    style_normal = doc.styles['Normal']
    style_normal.font.name = 'Calibri'
    style_normal.font.size = Pt(10.5)
    style_normal.font.color.rgb = C_DARK
    style_normal.paragraph_format.line_spacing = 1.15
    style_normal.paragraph_format.space_after = Pt(4)

    # ---------------------------------------------------------
    # 1. USE CASE DIAGRAM
    # ---------------------------------------------------------
    add_topic_heading(doc, "Use Case Diagram", C_PRIMARY)

    uc_img_path = "build_doc_assets/use_case_from_proposal.png"
    if os.path.exists(uc_img_path):
        p_img = doc.add_paragraph()
        p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_img.add_run().add_picture(uc_img_path, width=Inches(6.6))

    # ---------------------------------------------------------
    # 2. ACTIVITY DIAGRAM
    # ---------------------------------------------------------
    doc.add_page_break()
    add_topic_heading(doc, "Activity Diagram", C_PRIMARY)

    activity_diagrams = [
        ("Activity Diagram 1: Checker Entry", "diagrams/activity_diagram_1_checker_entry.jpg"),
        ("Activity Diagram 2: Bus Tracking & ETA", "diagrams/activity_diagram_2_bus_tracking_eta.png"),
        ("Activity Diagram 3: Submit Complaint", "diagrams/activity_diagram_3_submit_complaint.jpg"),
    ]

    for idx, (label, path) in enumerate(activity_diagrams):
        if idx > 0:
            doc.add_page_break()
        p_lbl = doc.add_paragraph()
        p_lbl.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p_lbl.paragraph_format.space_after = Pt(4)
        r_lbl = p_lbl.add_run(label)
        r_lbl.bold = True
        r_lbl.font.size = Pt(11)
        r_lbl.font.color.rgb = C_DARK

        if os.path.exists(path):
            p_img = doc.add_paragraph()
            p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p_img.add_run().add_picture(path, width=Inches(5.2))

    # ---------------------------------------------------------
    # 3. LIST OF PLANNED WORKS
    # ---------------------------------------------------------
    doc.add_page_break()
    add_topic_heading(doc, "List of Planned Works", C_PRIMARY)

    planned_works = [
        "Connect Passenger App, Checker App, and Web Admin Portal from mock services to live backend REST APIs (VITE_API_BASE_URL).",
        "Integrate live Firebase Authentication (Phone OTP for Passengers; Staff/Portal login for Checkers and Admins) across all frontend apps.",
        "Deploy the Backend API (/backend) to Vercel and provision production MongoDB Atlas database and scheduled cron aggregation.",
        "Configure live Google Maps Distance Matrix API key (GOOGLE_MAPS_API_KEY) for real-time traffic impedance and dynamic ETA estimation.",
        "Implement real-time push notifications via Firebase Cloud Messaging (FCM) and WebSocket/live updates for corridor alerts and complaints.",
        "Conduct Dhaka corridor field pilot testing (e.g., Mirpur 10 – Farmgate – Shahbagh) to benchmark ETA accuracy (MAE/RMSE) and offline sync resilience.",
        "Generate release keystore, build signed Android App Bundles (.aab) for Google Play Store release, and validate Capacitor iOS builds.",
    ]

    for item in planned_works:
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(4)
        p.add_run(item)

    # ---------------------------------------------------------
    # 4. LIST OF COMPLETED WORKS
    # ---------------------------------------------------------
    add_topic_heading(doc, "List of Completed Works", C_PRIMARY)

    completed_works = [
        "Monorepo & Design System: Structured npm workspaces (apps/passenger-app, apps/checker-app, web/admin-portal, packages/design-tokens, packages/mock-data) with WCAG AA design tokens and unified build scripts.",
        "Passenger Mobile App (com.pothe.passenger): Built 14 screens covering Splash & Language toggle, Onboarding, Phone Login, OTP Verification, Home Dashboard, Route Search, Checkpoint Timeline, Bus Detail & Live ETA, Corridor Tracking, Alerts, File Complaint, Grievance Tracking, Complaints History, and Profile.",
        "Checker Mobile App (com.pothe.checker): Built 10 screens covering Checker Login, Shift Dashboard with 50m Haversine Geofence validation, Bus Plate Selection, 3-Tap Passenger Counter (+1, +5, -1), Submission Confirmation, 60-Second Grace Buffer, Grace Correction, Offline Sync Queue, Shift History, and Profile/Handover.",
        "Web Admin Portal (web/admin-portal): Built role-gated dashboards for Government Transit Authority (DTCA) and Bus Fleet Owners featuring live corridor views, Recharts demand analytics, operator compliance scorecards, complaint oversight, and audit exports.",
        "Backend REST API (backend/): Implemented Node.js + Express + TypeScript serverless API (v1) with Mongoose (MongoDB), Firebase Admin SDK authentication/RBAC, OpenAPI/Swagger documentation (openapi.json), cron aggregation, and Vitest test suite.",
        "Native Android APKs: Configured Capacitor 6 (Android SDK 34, Gradle 8.2, OpenJDK 21) and compiled standalone debug APKs (apk-output/passenger/passenger-debug.apk and apk-output/checker/checker-debug.apk, 3.7 MB each).",
        "System Diagrams & Specifications: Prepared Use Case Diagram, 3 UML Activity Diagrams, SRS/SDD, and screen inventory documentation.",
    ]

    for item in completed_works:
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(4)
        p.add_run(item)

    # ---------------------------------------------------------
    # 5. PROOF OF COMPLETED WORKS
    # ---------------------------------------------------------
    doc.add_page_break()
    add_topic_heading(doc, "Proof of Completed Works", C_PRIMARY)

    ui_pairs = [
        (
            ("../screens/P05_home_destination_search.png", "P05: Home & Destination Search"),
            ("../screens/P06_route_results.png", "P06: Route Results"),
        ),
        (
            ("../screens/P07_buses_behind_me.png", "P07: Buses Behind Me"),
            ("../screens/P08_bus_detail.png", "P08: Bus Detail & ETA"),
        ),
        (
            ("../screens/P11_submit_complaint.png", "P11: Submit Complaint"),
            ("../screens/P12_my_complaints_tracking.png", "P12: Complaints Tracking"),
        ),
        (
            ("../screens/C02_checker_home_dashboard.png", "C02: Checker Dashboard (Geofence)"),
            ("../screens/C04_enter_passenger_counts.png", "C04: Enter Passenger Counts"),
        ),
        (
            ("../screens/C06_entry_rejected_geofence_error.png", "C06: Geofence Rejection Error"),
            ("../screens/C08_correct_or_void_entry.png", "C08: Correct or Void Entry"),
        ),
        (
            ("../screens/C07_entry_history.png", "C07: Entry History"),
            ("../screens/C09_offline_queue_sync.png", "C09: Offline Queue Sync"),
        ),
    ]

    for screen_a, screen_b in ui_pairs:
        grid_table = doc.add_table(rows=2, cols=2)
        grid_table.alignment = WD_TABLE_ALIGNMENT.CENTER
        grid_table.autofit = False

        for col_idx, (img_path, label) in enumerate([screen_a, screen_b]):
            cell_img = grid_table.cell(0, col_idx)
            cell_img.width = Inches(3.3)
            set_cell_margins(cell_img, top=50, bottom=30, left=50, right=50)
            set_cell_shading(cell_img, "F8FAFC")
            set_cell_border(
                cell_img,
                top={'sz': 4, 'val': 'single', 'color': 'E2E8F0'},
                left={'sz': 4, 'val': 'single', 'color': 'E2E8F0'},
                right={'sz': 4, 'val': 'single', 'color': 'E2E8F0'},
            )
            p_img = cell_img.paragraphs[0]
            p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
            if os.path.exists(img_path):
                p_img.add_run().add_picture(img_path, width=Inches(2.3))

            cell_txt = grid_table.cell(1, col_idx)
            cell_txt.width = Inches(3.3)
            set_cell_margins(cell_txt, top=30, bottom=50, left=50, right=50)
            set_cell_shading(cell_txt, "F1F5F9")
            set_cell_border(
                cell_txt,
                bottom={'sz': 4, 'val': 'single', 'color': 'CBD5E1'},
                left={'sz': 4, 'val': 'single', 'color': 'E2E8F0'},
                right={'sz': 4, 'val': 'single', 'color': 'E2E8F0'},
            )
            p_txt = cell_txt.paragraphs[0]
            p_txt.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r_lbl = p_txt.add_run(label)
            r_lbl.bold = True
            r_lbl.font.size = Pt(8.5)
            r_lbl.font.color.rgb = C_PRIMARY

        doc.add_paragraph()

    os.makedirs("docs", exist_ok=True)
    out_path_docs = "docs/Pothe_Lab_Performance_Report.docx"
    out_path_root = "Pothe_Lab_Performance_Report.docx"
    doc.save(out_path_docs)
    doc.save(out_path_root)
    print(f"Saved:\n- {out_path_docs}\n- {out_path_root}")


if __name__ == "__main__":
    create_document()
