document.addEventListener('DOMContentLoaded', () => {
    // State
    let releases = [];
    let currentFilter = 'all';
    let selectedUpdate = null;

    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const refreshIcon = refreshBtn.querySelector('.spinner-icon');
    const releasesContainer = document.getElementById('releases-container');
    const statusMessage = document.getElementById('status-message');
    const filterTabs = document.querySelectorAll('.filter-tab');
    
    // Composer elements
    const composerPanel = document.getElementById('composer-panel');
    const closeComposerBtn = document.getElementById('close-composer');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCounter = document.getElementById('char-counter');
    const tweetSubmitBtn = document.getElementById('tweet-submit-btn');
    const composerTag = document.getElementById('composer-tag');
    const composerDate = document.getElementById('composer-date');

    // Fetch and render data
    async function fetchReleases() {
        try {
            // Start spinning & loading state
            refreshIcon.classList.add('spinning');
            statusMessage.textContent = 'Updating release notes...';
            statusMessage.style.color = 'var(--accent-cyan)';
            
            const response = await fetch('/api/releases');
            const data = await response.json();
            
            if (data.success) {
                releases = data.releases;
                renderReleases();
                statusMessage.textContent = 'Successfully updated';
                statusMessage.style.color = 'var(--accent-green)';
            } else {
                throw new Error(data.error || 'Failed to fetch release notes');
            }
        } catch (error) {
            console.error('Fetch error:', error);
            statusMessage.textContent = 'Failed to load updates. Try again.';
            statusMessage.style.color = 'var(--accent-rose)';
            releasesContainer.innerHTML = `
                <div class="day-group" style="text-align: center; padding: 3rem;">
                    <i class="fa-solid fa-circle-exclamation" style="font-size: 3rem; color: var(--accent-rose); margin-bottom: 1rem;"></i>
                    <h3>Error Loading Releases</h3>
                    <p style="color: var(--text-secondary); margin-top: 0.5rem;">${error.message}</p>
                </div>
            `;
        } finally {
            // Stop spinning
            setTimeout(() => {
                refreshIcon.classList.remove('spinning');
            }, 500);
        }
    }

    // Render HTML of releases
    function renderReleases() {
        if (releases.length === 0) {
            releasesContainer.innerHTML = '<div class="day-group"><p>No release notes found.</p></div>';
            return;
        }

        releasesContainer.innerHTML = '';
        
        releases.forEach((day, dayIndex) => {
            // Filter updates within the day
            const filteredUpdates = day.updates.filter(update => {
                if (currentFilter === 'all') return true;
                if (currentFilter === 'Issue') {
                    return update.type.toLowerCase().includes('issue') || 
                           update.type.toLowerCase().includes('deprecation');
                }
                return update.type.toLowerCase() === currentFilter.toLowerCase();
            });

            if (filteredUpdates.length === 0) return;

            const dayGroup = document.createElement('div');
            dayGroup.className = 'day-group';
            dayGroup.style.animationDelay = `${dayIndex * 0.05}s`;

            const dayHeader = document.createElement('div');
            dayHeader.className = 'day-header';
            
            const dayTitle = document.createElement('h3');
            dayTitle.className = 'day-title';
            dayTitle.textContent = day.date;
            
            const dayLink = document.createElement('a');
            dayLink.className = 'day-link';
            dayLink.href = day.link;
            dayLink.target = '_blank';
            dayLink.innerHTML = 'View Source <i class="fa-solid fa-arrow-up-right-from-square"></i>';

            dayHeader.appendChild(dayTitle);
            dayHeader.appendChild(dayLink);
            dayGroup.appendChild(dayHeader);

            filteredUpdates.forEach((update, updateIndex) => {
                const updateItem = document.createElement('div');
                updateItem.className = 'update-item';
                
                // Determine badge type class
                let badgeClass = 'badge-general';
                const lowerType = update.type.toLowerCase();
                if (lowerType.includes('feature')) badgeClass = 'badge-feature';
                else if (lowerType.includes('announcement')) badgeClass = 'badge-announcement';
                else if (lowerType.includes('issue') || lowerType.includes('deprecation')) badgeClass = 'badge-issue';

                const updateMeta = document.createElement('div');
                updateMeta.className = 'update-meta';

                const badge = document.createElement('span');
                badge.className = `update-badge ${badgeClass}`;
                badge.textContent = update.type;

                const actions = document.createElement('div');
                actions.className = 'update-actions';

                const tweetBtn = document.createElement('button');
                tweetBtn.className = 'btn-card-tweet';
                tweetBtn.innerHTML = '<i class="fa-brands fa-x-twitter"></i> Tweet';
                
                // Tweet click action
                tweetBtn.addEventListener('click', (e) => {
                    e.stopPropagation(); // Prevent select container
                    selectForTweet(update, day.date);
                });

                actions.appendChild(tweetBtn);
                updateMeta.appendChild(badge);
                updateMeta.appendChild(actions);

                const updateBody = document.createElement('div');
                updateBody.className = 'update-body';
                updateBody.innerHTML = update.body;

                updateItem.appendChild(updateMeta);
                updateItem.appendChild(updateBody);

                // Clicking the item selects it for Tweeting
                updateItem.addEventListener('click', () => {
                    // Highlight selected item
                    document.querySelectorAll('.update-item').forEach(el => el.classList.remove('selected'));
                    updateItem.classList.add('selected');
                    selectForTweet(update, day.date);
                });

                dayGroup.appendChild(updateItem);
            });

            releasesContainer.appendChild(dayGroup);
        });

        if (releasesContainer.innerHTML === '') {
            releasesContainer.innerHTML = `
                <div class="day-group" style="text-align: center; padding: 3rem;">
                    <i class="fa-solid fa-filter" style="font-size: 3rem; color: var(--text-secondary); margin-bottom: 1rem;"></i>
                    <h3>No matching updates found</h3>
                    <p style="color: var(--text-secondary); margin-top: 0.5rem;">There are no release notes matching "${currentFilter}" filter.</p>
                </div>
            `;
        }
    }

    // Set up tweet composer
    function selectForTweet(update, date) {
        selectedUpdate = update;
        
        // Clean content for tweeting (strip html tags, simplify spaces)
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = update.body;
        let plainText = tempDiv.textContent || tempDiv.innerText || "";
        
        // Trim spaces
        plainText = plainText.replace(/\s+/g, ' ').trim();
        
        // Construct pre-populated tweet draft
        const prefix = `[BigQuery ${update.type}] (${date}): `;
        const suffix = ` #GCP #BigQuery`;
        
        // Limit text to fit the 280 X character limit with space for tags/date
        const maxLength = 280 - prefix.length - suffix.length;
        if (plainText.length > maxLength) {
            plainText = plainText.substring(0, maxLength - 3) + '...';
        }
        
        const fullTweet = `${prefix}${plainText}${suffix}`;
        
        // Setup composer UI
        composerTag.textContent = update.type;
        composerTag.className = `context-tag badge-${update.type.toLowerCase().includes('feature') ? 'feature' : update.type.toLowerCase().includes('announcement') ? 'announcement' : 'issue'}`;
        composerDate.textContent = date;
        tweetTextarea.value = fullTweet;
        
        // Show composer panel
        composerPanel.classList.remove('hidden');
        composerPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        updateCharCounter();
    }

    function updateCharCounter() {
        const remaining = 280 - tweetTextarea.value.length;
        charCounter.textContent = remaining;
        
        if (remaining < 0) {
            charCounter.style.color = 'var(--accent-rose)';
            tweetSubmitBtn.disabled = true;
            tweetSubmitBtn.style.opacity = '0.5';
        } else {
            charCounter.style.color = 'var(--text-secondary)';
            tweetSubmitBtn.disabled = false;
            tweetSubmitBtn.style.opacity = '1';
        }
    }

    // Event Listeners
    refreshBtn.addEventListener('click', fetchReleases);
    
    tweetTextarea.addEventListener('input', updateCharCounter);
    
    closeComposerBtn.addEventListener('click', () => {
        composerPanel.classList.add('hidden');
        document.querySelectorAll('.update-item').forEach(el => el.classList.remove('selected'));
    });

    tweetSubmitBtn.addEventListener('click', () => {
        const text = encodeURIComponent(tweetTextarea.value);
        const twitterUrl = `https://twitter.com/intent/tweet?text=${text}`;
        window.open(twitterUrl, '_blank');
    });

    filterTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            filterTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFilter = tab.getAttribute('data-filter');
            renderReleases();
        });
    });

    // Initial fetch
    fetchReleases();
});
