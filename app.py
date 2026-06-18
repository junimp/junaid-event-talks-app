from flask import Flask, jsonify, render_template
import urllib.request
import xml.etree.ElementTree as ET
import re
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_html_content(html_content):
    """
    Parses the HTML content of an entry to extract individual updates.
    An entry content might look like:
    <h3>Feature</h3>
    <p>Description...</p>
    <h3>Issue</h3>
    <p>Description...</p>
    
    We want to split this by <h3> tags and return a list of updates, each with a type (e.g. Feature, Issue) and content.
    """
    if not html_content:
        return []
    
    # Simple regex splitting to parse <h3> headings and their subsequent content
    # We find all occurrences of <h3>...</h3> and grab everything until the next <h3> or the end of the string
    pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL | re.IGNORECASE)
    matches = pattern.findall(html_content)
    
    updates = []
    for match in matches:
        update_type = match[0].strip()
        update_body = match[1].strip()
        updates.append({
            "type": update_type,
            "body": update_body
        })
        
    # Fallback if no <h3> headings found
    if not updates:
        updates.append({
            "type": "General",
            "body": html_content
        })
        
    return updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        # Fetch XML feed
        req = urllib.request.Request(
            FEED_URL, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
        )
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
            
        # Parse XML
        root = ET.fromstring(xml_data)
        
        # Atom feed namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            title_text = title.text if title is not None else ""
            
            updated = entry.find('atom:updated', ns)
            updated_text = updated.text if updated is not None else ""
            
            link = entry.find('atom:link', ns)
            link_href = link.attrib.get('href', '') if link is not None else ""
            
            content = entry.find('atom:content', ns)
            content_html = content.text if content is not None else ""
            
            # Parse individual updates from the HTML content
            parsed_updates = parse_html_content(content_html)
            
            entries.append({
                "date": title_text,
                "updated_raw": updated_text,
                "link": link_href,
                "updates": parsed_updates
            })
            
        return jsonify({"success": True, "releases": entries})
        
    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
