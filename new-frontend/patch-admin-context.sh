#!/bin/bash
# Patch AdminPortal.tsx to add data attributes for context tracking

FILE="/home/chinhan/Downloads/open-webui-main/new-frontend/src/AdminPortal.tsx"

# Backup original file
cp "$FILE" "$FILE.backup-context"

# Add data attributes to student rows (line 505)
sed -i '505s/<tr key={item.id} className="hover:bg-slate-50 transition-colors">/<tr key={item.id} className="hover:bg-slate-50 transition-colors" data-entity="student" data-id={item.id} data-label={item.full_name} data-student-code={item.student_code} data-class={item.class_name}>/' "$FILE"

# Add data attributes to subject rows (line 582)
sed -i '582s/<tr key={item.id} className="hover:bg-slate-50 transition-colors">/<tr key={item.id} className="hover:bg-slate-50 transition-colors" data-entity="subject" data-id={item.id} data-label={item.subject_name} data-subject-code={item.subject_code} data-credits={item.credits}>/' "$FILE"

# Add data attributes to exam rows (line 657)
sed -i '657s/<tr key={item.id} className="hover:bg-slate-50 transition-colors">/<tr key={item.id} className="hover:bg-slate-50 transition-colors" data-entity="exam" data-id={item.id} data-label={`${item.subject_name} - ${item.exam_date}`} data-subject={item.subject_name} data-date={item.exam_date} data-shift={item.exam_shift}>/' "$FILE"

# Add data attributes to score rows (line 773)
sed -i '773s/<tr key={item.id} className="hover:bg-slate-50 transition-colors">/<tr key={item.id} className="hover:bg-slate-50 transition-colors" data-entity="score" data-id={item.id} data-label={item.student_name} data-student={item.student_name} data-subject={item.subject_name} data-score={item.score}>/' "$FILE"

echo "✅ AdminPortal.tsx patched successfully"
echo "📄 Backup saved to: $FILE.backup-context"
